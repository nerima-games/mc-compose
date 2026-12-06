/**
 * Tests for `scripts/status/acceptance.ts`: a mocked GitHub API goes in, the
 * `ReleaseAcceptance` of DoD-9 comes out. The mock answers by path and
 * `undefined` stands for HTTP 404, as in `build.ts`.
 */
import { describe, expect, it } from '@effect/vitest'
import { aggregate, type AggregatePorts } from '../../scripts/status/aggregate'
import { ACCEPTANCE_REPOSITORY, DEPLOYMENTS_READ, fetchAcceptanceFrom, type GithubGet } from '../../scripts/status/acceptance'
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
const deployment = (id: number, sha: string, runId: number, statusAt: string, logUrl?: string) => ({
  deployment: { id, sha },
  statuses: [
    { created_at: statusAt, log_url: logUrl ?? `https://github.com/${ACCEPTANCE_REPOSITORY}/actions/runs/${runId}/jobs/9` },
  ],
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
  answers.set(`${REPO}/deployments?environment=release&per_page=100`, deployments.map((item) => item.at.deployment))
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

  it('passes DoD-9 for an approval of the candidate version and fails it for a rejection', async () => {
    const verdictOf = async (state: string) =>
      evaluateDods({
        runs: [],
        currency: currency(),
        acceptance: await fetchAcceptanceFrom(
          mockApi({
            mainVersion: '0.2.0',
            deployments: [{ at: deployment(11, MAIN_SHA, 501, '2026-12-07T01:02:03Z'), version: '0.2.0', approvals: [approval(state, 'reviewer')] }],
          }),
        ),
      })[8]?.verdict

    expect(await verdictOf('approved')).toBe('pass')
    expect(await verdictOf('rejected')).toBe('fail')
  })

  it('fails DoD-9 when one deployment of the candidate was rejected, even if another was approved and got a later status', async () => {
    // Deployment 11 was approved first, deployment 12 was rejected, and then 11 received one more status: its newest status
    // is now the latest of the two. Ordering by that time would pick the approval.
    const acceptance = await fetchAcceptanceFrom(
      mockApi({
        mainVersion: '0.2.0',
        deployments: [
          { at: deployment(11, MAIN_SHA, 501, '2026-12-09T00:00:00Z'), version: '0.2.0', approvals: [approval('approved', 'reviewer')] },
          { at: deployment(12, MAIN_SHA, 502, '2026-12-08T00:00:00Z'), version: '0.2.0', approvals: [approval('rejected', 'reviewer')] },
        ],
      }),
    )

    expect(evaluateDods({ runs: [], currency: currency(), acceptance })[8]?.verdict).toBe('fail')
  })

  describe('a read that fails is reported apart from a missing environment', () => {
    const readDod9 = async (get: GithubGet) => {
      const ports: AggregatePorts = {
        fetchStatusRun: async (source) => ({ kind: 'failed', source, reason: 'HTTP 404' }),
        fetchCi: async (repository) => ({ kind: 'failed', repository, reason: 'no CI data' }),
        fetchAcceptance: () => fetchAcceptanceFrom(get),
        now: () => NOW,
      }
      const result = await aggregate(ports, { mainCommits: currency().mainCommits, publishedVersion: undefined })
      const dod9 = result.dods.find((item) => item.dod === 9)
      if (dod9 === undefined) throw new Error('no DoD-9')
      return dod9
    }
    const failing = (needle: string, status: number): GithubGet => {
      const inner = mockApi({
        mainVersion: '0.2.0',
        deployments: [{ at: deployment(11, MAIN_SHA, 501, '2026-12-07T00:00:00Z'), version: '0.2.0', approvals: [approval('approved', 'reviewer')] }],
      })
      return async (path) => {
        if (path.includes(needle)) throw new Error(`GitHub API ${path}: HTTP ${status}`)
        return inner(path)
      }
    }

    it.each([
      ['the deployments list', '/deployments?', 403],
      ['the approvals of a run', '/approvals', 500],
    ])('keeps the request and the HTTP status when %s fails', async (_name, needle, status) => {
      const dod9 = await readDod9(failing(needle, status))

      expect(dod9.verdict).toBe('missing')
      expect(dod9.issues).toHaveLength(1)
      expect(dod9.issues[0]).toMatchObject({ code: 'acceptance-unreadable' })
      expect(JSON.stringify(dod9.issues)).toContain(needle)
      expect(JSON.stringify(dod9.issues)).toContain(`HTTP ${status}`)
    })

    it('names the deployment when its newest status has an empty log_url', async () => {
      const get = mockApi({
        mainVersion: '0.2.0',
        deployments: [
          {
            at: deployment(11, MAIN_SHA, 501, '2026-12-07T00:00:00Z', ''),
            version: '0.2.0',
            approvals: [approval('approved', 'reviewer')],
          },
        ],
      })
      const dod9 = await readDod9(get)

      expect(dod9.verdict).toBe('missing')
      expect(dod9.issues).toEqual([{ code: 'acceptance-unreadable', reason: 'deployment 11 has no log_url on its newest status' }])
    })

    const oneDeployment = (): Api => ({
      mainVersion: '0.2.0',
      deployments: [{ at: deployment(11, MAIN_SHA, 501, '2026-12-07T00:00:00Z'), version: '0.2.0', approvals: [approval('approved', 'reviewer')] }],
    })
    const reasonOf = (dod9: Awaited<ReturnType<typeof readDod9>>): string => {
      const issue = dod9.issues[0]
      if (issue?.code !== 'acceptance-unreadable') throw new Error(`expected acceptance-unreadable, got ${JSON.stringify(dod9.issues)}`)
      return issue.reason
    }

    it('does not pass when the deployments page is full, because a rejection may lie beyond it', async () => {
      const inner = mockApi(oneDeployment())
      const full: GithubGet = async (path) =>
        path.includes('/deployments?')
          ? Array.from({ length: DEPLOYMENTS_READ }, (_unused, index) => ({ id: 1000 + index, sha: MAIN_SHA }))
          : inner(path)
      const dod9 = await readDod9(full)

      expect(dod9.verdict).toBe('missing')
      expect(reasonOf(dod9)).toContain('上限件数')
    })

    it.each([
      ['has no status', { statuses: [] as ReadonlyArray<unknown> }, 'deployment 11 has no status'],
      [
        'has a log_url that is not an Actions run URL',
        { statuses: [{ created_at: '2026-12-07T00:00:00Z', log_url: 'https://example.com/elsewhere' }] },
        'deployment 11 has a log_url that is not an Actions run URL',
      ],
    ])('fails the read, naming the deployment, when it %s', async (_name, replacement, reason) => {
      const inner = mockApi(oneDeployment())
      const get: GithubGet = async (path) => (path.endsWith('/deployments/11/statuses') ? replacement.statuses : inner(path))
      const dod9 = await readDod9(get)

      expect(dod9.verdict).toBe('missing')
      expect(reasonOf(dod9)).toContain(reason)
    })

    it('fails the read, naming the deployment, when no package.json exists at its commit', async () => {
      const inner = mockApi(oneDeployment())
      const get: GithubGet = async (path) => (path.includes(`package.json?ref=${MAIN_SHA}`) && !path.endsWith('ref=main') ? undefined : inner(path))
      const dod9 = await readDod9(get)

      expect(dod9.verdict).toBe('missing')
      expect(reasonOf(dod9)).toContain('deployment 11 has no package.json')
    })

    it.each([
      ['the deployments list', '/deployments?'],
      ['the statuses of a deployment', '/statuses'],
      ['the approvals of a run', '/approvals'],
    ])('keeps the path and HTTP 404 when %s answers 404', async (_name, needle) => {
      const inner = mockApi(oneDeployment())
      const get: GithubGet = async (path) => (path.includes(needle) ? undefined : inner(path))
      const reason = reasonOf(await readDod9(get))

      expect(reason).toContain(needle)
      expect(reason).toContain('HTTP 404')
      expect(reason).not.toContain('unexpected shape')
    })

    it('still reports a missing environment as no-acceptance-environment', async () => {
      const dod9 = await readDod9(mockApi({ environment: undefined }))

      expect(dod9.issues).toEqual([{ code: 'no-acceptance-environment' }])
    })
  })
})
