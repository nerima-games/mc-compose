/**
 * Tests for `scripts/status/acceptance.ts`: a mocked GitHub API goes in, the
 * `ReleaseAcceptance` of DoD-9 comes out. The mock answers by path and
 * `undefined` stands for HTTP 404, as in `build.ts`.
 */
import { describe, expect, it } from '@effect/vitest'
import { aggregate, type AggregatePorts } from '../../scripts/status/aggregate'
import { ACCEPTANCE_REPOSITORY, fetchAcceptanceFrom, type GithubGet } from '../../scripts/status/acceptance'
import { evaluateDods } from '../../scripts/status/dod-rules'
import { NOW, currency } from './fixtures'

const REPO = `/repos/${ACCEPTANCE_REPOSITORY}`
const MAIN_SHA = 'c'.repeat(40)
const OLD_SHA = 'd'.repeat(40)

const packageJson = (version: string) => ({ content: Buffer.from(JSON.stringify({ name: 'x', version })).toString('base64') })

const approval = (state: string, login: string, environment = 'release') => ({
  state,
  user: { login },
  environments: [{ name: environment }],
})

/** A deployment of Environment `release` whose newest status is at `statusAt` and whose run is `runId`. */
const deployment = (id: number, sha: string, runId: number, statusAt: string) => ({
  deployment: { id, sha },
  statuses: [{ created_at: statusAt, log_url: `https://github.com/${ACCEPTANCE_REPOSITORY}/actions/runs/${runId}/jobs/9` }],
})

type Deployed = ReturnType<typeof deployment>

type Api = {
  readonly environment?: unknown
  readonly mainVersion?: string
  readonly deployments?: ReadonlyArray<{ readonly at: Deployed; readonly version: string; readonly approvals: unknown }>
}

const mockApi = (api: Api): GithubGet => {
  const answers = new Map<string, unknown>()
  answers.set(`${REPO}/environments/release`, 'environment' in api ? api.environment : { name: 'release' })
  const deployments = api.deployments ?? []
  answers.set(`${REPO}/deployments?environment=release&per_page=30`, deployments.map((item) => item.at.deployment))
  if (api.mainVersion !== undefined) answers.set(`${REPO}/contents/package.json?ref=main`, packageJson(api.mainVersion))
  for (const item of deployments) {
    const { deployment: target, statuses } = item.at
    const runId = /runs\/(\d+)\//.exec(statuses[0]?.log_url ?? '')?.[1]
    answers.set(`${REPO}/deployments/${target.id}/statuses`, statuses)
    answers.set(`${REPO}/contents/package.json?ref=${target.sha}`, packageJson(item.version))
    answers.set(`${REPO}/actions/runs/${runId}/approvals`, item.approvals)
  }
  return async (path) => {
    if (answers.has(path)) return answers.get(path)
    // A package.json that the mock does not hold does not exist: HTTP 404.
    if (path.includes('/contents/package.json')) return undefined
    throw new Error(`unexpected request ${path}`)
  }
}

describe('fetchAcceptanceFrom', () => {
  it('is absent when Environment release does not exist (HTTP 404)', async () => {
    expect(await fetchAcceptanceFrom(mockApi({ environment: undefined }))).toEqual({ environment: 'absent' })
  })

  it('has no candidate and no decision for an environment that has no deployment and no package.json on main', async () => {
    expect(await fetchAcceptanceFrom(mockApi({}))).toEqual({ environment: 'present', candidateVersion: undefined, decisions: [] })
  })

  it('reads the candidate from package.json on main and the decision from the approvals of the deployment run', async () => {
    const at = '2026-12-07T01:02:03Z'
    const acceptance = await fetchAcceptanceFrom(
      mockApi({
        mainVersion: '0.2.0',
        deployments: [{ at: deployment(11, MAIN_SHA, 501, at), version: '0.2.0', approvals: [approval('approved', 'reviewer')] }],
      }),
    )

    expect(acceptance).toEqual({
      environment: 'present',
      candidateVersion: '0.2.0',
      decisions: [{ version: '0.2.0', decidedBy: 'reviewer', decidedAt: at, state: 'approved' }],
    })
  })

  it('keeps the version of the commit each deployment was made for, so an old approval stays attached to its version', async () => {
    const acceptance = await fetchAcceptanceFrom(
      mockApi({
        mainVersion: '0.2.0',
        deployments: [
          { at: deployment(12, MAIN_SHA, 502, '2026-12-07T00:00:00Z'), version: '0.2.0', approvals: [approval('rejected', 'reviewer')] },
          { at: deployment(11, OLD_SHA, 501, '2026-12-01T00:00:00Z'), version: '0.1.0', approvals: [approval('approved', 'reviewer')] },
        ],
      }),
    )

    expect(acceptance).toMatchObject({
      decisions: [
        { version: '0.2.0', state: 'rejected' },
        { version: '0.1.0', state: 'approved' },
      ],
    })
  })

  it('records no decision for a deployment still waiting for review, or for an approval of another environment', async () => {
    const acceptance = await fetchAcceptanceFrom(
      mockApi({
        mainVersion: '0.2.0',
        deployments: [
          { at: deployment(12, MAIN_SHA, 502, '2026-12-07T00:00:00Z'), version: '0.2.0', approvals: [] },
          { at: deployment(11, OLD_SHA, 501, '2026-12-01T00:00:00Z'), version: '0.1.0', approvals: [approval('approved', 'reviewer', 'staging')] },
        ],
      }),
    )

    expect(acceptance).toMatchObject({ environment: 'present', decisions: [] })
  })

  it('throws on a response that is not the documented shape, and on any failure other than 404', async () => {
    const get = mockApi({ mainVersion: '0.2.0' })
    const malformed: GithubGet = async (path) => (path.includes('/deployments?') ? { not: 'an array' } : get(path))
    const broken: GithubGet = async (path) => {
      if (path.endsWith('/environments/release')) throw new Error('GitHub API: HTTP 500')
      return get(path)
    }

    await expect(fetchAcceptanceFrom(malformed)).rejects.toThrow('deployments')
    await expect(fetchAcceptanceFrom(broken)).rejects.toThrow('HTTP 500')
  })

  it('makes DoD-9 pass for an approval of the candidate version, fail for a rejection, and missing when the read throws', async () => {
    const dod9 = async (api: Api | GithubGet) => {
      const get = typeof api === 'function' ? api : mockApi(api)
      const ports: AggregatePorts = {
        fetchStatusRun: async (source) => ({ kind: 'failed', source, reason: 'HTTP 404' }),
        fetchCi: async (repository) => ({ kind: 'failed', repository, reason: 'no CI data' }),
        fetchAcceptance: () => fetchAcceptanceFrom(get),
        now: () => NOW,
      }
      const result = await aggregate(ports, { mainCommits: currency().mainCommits, publishedVersion: undefined })
      return result.dods.find((item) => item.dod === 9)?.verdict
    }
    const decided = (state: string): Api => ({
      mainVersion: '0.2.0',
      deployments: [{ at: deployment(11, MAIN_SHA, 501, '2026-12-07T01:02:03Z'), version: '0.2.0', approvals: [approval(state, 'reviewer')] }],
    })

    expect(await dod9(decided('approved'))).toBe('pass')
    expect(await dod9(decided('rejected'))).toBe('fail')
    expect(await dod9(async () => Promise.reject(new Error('HTTP 503')))).toBe('missing')
    expect(evaluateDods({ runs: [], currency: currency(), acceptance: await fetchAcceptanceFrom(mockApi({ environment: undefined })) })[8]?.verdict).toBe('missing')
  })
})
