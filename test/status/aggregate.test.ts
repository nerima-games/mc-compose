/**
 * Tests for `scripts/status/aggregate.ts`: injected fetches go in, the thirteen
 * DoD cards and the fetch-failure report come out. No test here touches the
 * network; `build.ts` is where the real fetches are wired.
 */
import { describe, expect, it } from '@effect/vitest'
import { Result } from 'effect'
import { aggregate, type AggregatePorts } from '../../scripts/status/aggregate'
import type { DodResult } from '../../scripts/status/dod-rules'
import { DOD_IDS, ORGANIZATION, REPOSITORIES, SOURCES, type DodId } from '../../scripts/status/registry'
import { decodeStatusRun } from '../../scripts/status/schema'
import { COMMIT, FRESH, NOW, OTHER_COMMIT, check, currency, run } from './fixtures'

const input = () => {
  const c = currency()
  return { mainCommits: c.mainCommits, publishedVersion: c.publishedVersion }
}

const resultOf = (results: ReadonlyArray<DodResult>, dod: DodId): DodResult => {
  const found = results.find((result) => result.dod === dod)
  if (found === undefined) throw new Error(`no result for DoD-${dod}`)
  return found
}

const checkById = (result: Awaited<ReturnType<typeof aggregate>>, id: string) => {
  for (const run of result.runs) {
    const check = run.checks.find((item) => item.id === id)
    if (check !== undefined) return check
  }
  throw new Error(`no synthesized check ${id}`)
}

/** The one synthetic `status-site` run the aggregator produced; all of them share the same identity. */
const synthesizedRun = (result: Awaited<ReturnType<typeof aggregate>>) => {
  const found = result.runs.find((item) => item.workflow === 'status-site')
  if (found === undefined) throw new Error('no synthesized status-site run')
  return found
}

/** The latest completed CI run of `repository`, with `headSha` as its head and a completion time far older than 48 hours. */
const ciRun = (repository: string, headSha: string) => ({
  id: 1,
  htmlUrl: `https://github.com/${ORGANIZATION}/${repository}/actions/runs/1`,
  headSha,
  completedAt: new Date(NOW - 30 * 24 * 60 * 60 * 1000).toISOString(),
})

/** Fetched results and CI are empty or failed by default; each test overrides the one port it cares about. */
const basePorts = (): AggregatePorts => ({
  fetchStatusRun: async () => ({ kind: 'ok', run: run([]) }),
  fetchCi: async (repository) => ({ kind: 'failed', repository, reason: 'no CI data' }),
  fetchAcceptance: async () => ({ environment: 'absent' }),
  now: () => NOW,
})

describe('aggregate', () => {
  it('returns all thirteen DoD in order, each missing, when nothing is fetched', async () => {
    const result = await aggregate(basePorts(), input())

    expect(result.dods).toHaveLength(13)
    expect(result.dods.map((item) => item.dod)).toEqual([...DOD_IDS])
    expect(result.dods.map((item) => item.verdict)).toEqual(DOD_IDS.map(() => 'missing'))
  })

  it('does not pass DoD-6 when only the main CI run passed and conformance is missing', async () => {
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchCi: async (repository) => ({
        kind: 'ok',
        repository,
        main: { verdict: 'pass' },
        conformance: { verdict: 'not-run' },
        run: ciRun(repository, COMMIT),
      }),
    }
    const result = await aggregate(ports, input())
    const dod6 = resultOf(result.dods, 6)

    expect(dod6.verdict).toBe('missing')
    expect(dod6.counts.pass).toBe(REPOSITORIES.length)
    expect(dod6.counts.missing).toBe(REPOSITORIES.length)
  })

  describe('the age of a CI run (D-10)', () => {
    const allPass = (headOf: (repository: string) => string): AggregatePorts => ({
      ...basePorts(),
      fetchCi: async (repository) => ({
        kind: 'ok',
        repository,
        main: { verdict: 'pass' },
        conformance: { verdict: 'pass' },
        run: ciRun(repository, headOf(repository)),
      }),
    })

    it('passes DoD-6 when every run head is its main, even for a run 30 days old', async () => {
      const result = await aggregate(allPass(() => COMMIT), input())
      const dod6 = resultOf(result.dods, 6)

      expect(dod6.verdict).toBe('pass')
      expect(dod6.counts.pass).toBe(REPOSITORIES.length * 2)
    })

    it('stales exactly the repository whose run head is not its main', async () => {
      const result = await aggregate(allPass((repository) => (repository === 'mc-kernel' ? OTHER_COMMIT : COMMIT)), input())
      const dod6 = resultOf(result.dods, 6)

      expect(dod6.verdict).toBe('stale')
      expect(dod6.counts.stale).toBe(2)
      expect(dod6.issues).toContainEqual({ code: 'check', id: 'ci/mc-kernel/main', verdict: 'stale' })
      expect(dod6.issues).toContainEqual({ code: 'check', id: 'ci/mc-kernel/conformance', verdict: 'stale' })
    })

    it('stales every pass when the main of the repositories could not be read', async () => {
      const result = await aggregate(allPass(() => COMMIT), { ...input(), mainCommits: {} })

      expect(resultOf(result.dods, 6).verdict).toBe('stale')
    })

    it('leaves a repository whose CI fetch failed missing, not stale or passing', async () => {
      const ports: AggregatePorts = {
        ...allPass(() => COMMIT),
        fetchCi: async (repository) =>
          repository === 'mc-kernel'
            ? { kind: 'failed', repository, reason: 'HTTP 502' }
            : { kind: 'ok', repository, main: { verdict: 'pass' }, conformance: { verdict: 'pass' }, run: ciRun(repository, COMMIT) },
      }
      const result = await aggregate(ports, input())

      expect(resultOf(result.dods, 6).verdict).toBe('missing')
      expect(result.currency.ciHeads[`${ORGANIZATION}/mc-kernel`]).toBeUndefined()
    })
  })

  it('keeps DoD-9 missing with the no-acceptance-environment issue when no release environment exists', async () => {
    const result = await aggregate(basePorts(), input())
    const dod9 = resultOf(result.dods, 9)

    expect(dod9.verdict).toBe('missing')
    expect(dod9.issues).toEqual([{ code: 'no-acceptance-environment' }])
  })

  it('lists a failed status fetch in failed and does not fabricate its checks', async () => {
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchStatusRun: async (source) => ({ kind: 'failed', source, reason: 'HTTP 503' }),
      fetchCi: async (repository) => ({
        kind: 'ok',
        repository,
        main: { verdict: 'pass' },
        conformance: { verdict: 'not-run' },
      }),
    }
    const result = await aggregate(ports, input())
    const firstSource = SOURCES[0]
    if (firstSource === undefined) throw new Error('SOURCES is empty')

    expect(result.failed).toHaveLength(SOURCES.length)
    expect(result.failed).toContainEqual({ repo: firstSource.repo, workflow: firstSource.workflow, reason: 'HTTP 503' })
    expect(resultOf(result.dods, 1).verdict).toBe('missing')
  })

  it('lists a failed CI fetch in failed and leaves its ci/* checks missing', async () => {
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchCi: async (repository) => ({ kind: 'failed', repository, reason: 'GitHub API down' }),
    }
    const result = await aggregate(ports, input())
    const dod6 = resultOf(result.dods, 6)

    expect(result.failed).toHaveLength(REPOSITORIES.length)
    expect(result.failed).toContainEqual({ repo: `${ORGANIZATION}/mc-compose`, workflow: 'ci', reason: 'GitHub API down' })
    expect(dod6.verdict).toBe('missing')
    expect(dod6.counts.pass).toBe(0)
  })

  it('fetchCi が失敗 + 鮮度内の nightly の pass がある → DoD-6 は pass にならない', async () => {
    // mc-compose's nightly publisher reports both ci/* checks fresh-passing, but the
    // aggregator's own CI fetch fails for mc-compose, so DoD-6 must not go green.
    const nightlyPass = run(
      [check('ci/mc-compose/main', { measuredAt: FRESH }), check('ci/mc-compose/conformance', { measuredAt: FRESH })],
      { repo: `${ORGANIZATION}/mc-compose`, workflow: 'nightly' },
    )
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchStatusRun: async () => ({ kind: 'ok', run: nightlyPass }),
      fetchCi: async (repository) =>
        repository === 'mc-compose'
          ? { kind: 'failed', repository, reason: 'GitHub API down' }
          : { kind: 'ok', repository, main: { verdict: 'pass' }, conformance: { verdict: 'pass' } },
    }
    const result = await aggregate(ports, input())
    const dod6 = resultOf(result.dods, 6)

    expect(dod6.verdict).not.toBe('pass')
    expect(dod6.verdict).toBe('missing')
  })

  it('lists an unreadable status file in unreadable and does not count its checks', async () => {
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchStatusRun: async (source) => ({ kind: 'unreadable', source, reason: 'decode failed' }),
    }
    const result = await aggregate(ports, input())
    const firstSource = SOURCES[0]
    if (firstSource === undefined) throw new Error('SOURCES is empty')

    expect(result.unreadable).toHaveLength(SOURCES.length)
    expect(result.unreadable).toContainEqual({ repo: firstSource.repo, workflow: firstSource.workflow, reason: 'decode failed' })
    expect(resultOf(result.dods, 1).verdict).toBe('missing')
  })

  it('turns a still-running main CI run into missing, never fail', async () => {
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchCi: async (repository) => ({
        kind: 'ok',
        repository,
        main: { verdict: 'not-run', reason: 'main CI run has not concluded' },
        conformance: { verdict: 'not-run' },
      }),
    }
    const result = await aggregate(ports, input())
    const main = checkById(result, 'ci/mc-compose/main')

    expect(main.verdict).toBe('missing')
    expect(main.reason).toBe('main CI run has not concluded')
    const dod6 = resultOf(result.dods, 6)
    expect(dod6.verdict).toBe('missing')
    expect(dod6.counts.fail).toBe(0)
  })

  it('puts the real run URL into evidence and reason, never a fabricated runs/0 URL', async () => {
    const runUrl = 'https://github.com/nerima-games/mc-render/actions/runs/46180563000'
    const headSha = 'c'.repeat(40)
    const ports: AggregatePorts = {
      ...basePorts(),
      fetchCi: async (repository) => ({
        kind: 'ok',
        repository,
        main: { verdict: 'fail', reason: `main CI concluded failure (${runUrl})` },
        conformance: { verdict: 'fail', reason: `conformance concluded failure (${runUrl})` },
        run: { id: 46180563000, htmlUrl: runUrl, headSha, completedAt: '2026-11-28T19:21:30Z' },
      }),
    }
    const result = await aggregate(ports, input())
    const main = checkById(result, 'ci/mc-render/main')

    expect(main.verdict).toBe('fail')
    expect(main.measuredAt).toBe('2026-11-28T19:21:30Z')
    expect(main.evidence.some((item) => item.caption?.includes(runUrl))).toBe(true)
    expect(main.reason).toContain(runUrl)

    const conformance = checkById(result, 'ci/mc-render/conformance')
    expect(conformance.evidence.some((item) => item.caption?.includes(runUrl))).toBe(true)

    // The synthesized status-site run now legitimately ends in `runs/0` outside Actions,
    // so assert on the checks' evidence and reason instead of the whole run.
    for (const id of ['ci/mc-render/main', 'ci/mc-render/conformance'] as const) {
      const ciCheck = checkById(result, id)
      expect(ciCheck.reason).not.toContain('runs/0')
      expect(ciCheck.evidence.every((item) => !item.caption?.includes('runs/0'))).toBe(true)
    }
  })

  it('synthesized run uses the Actions identity and decodes when the env vars are set', async () => {
    const saved = ['GITHUB_RUN_ID', 'GITHUB_REPOSITORY', 'GITHUB_SERVER_URL'].map((name) => [name, process.env[name]] as const)
    process.env['GITHUB_RUN_ID'] = '12345'
    process.env['GITHUB_REPOSITORY'] = `${ORGANIZATION}/mc-compose`
    process.env['GITHUB_SERVER_URL'] = 'https://github.com'
    try {
      const ports: AggregatePorts = {
        ...basePorts(),
        fetchCi: async (repository) => ({
          kind: 'ok',
          repository,
          main: { verdict: 'pass' },
          conformance: { verdict: 'pass' },
        }),
      }
      const result = await aggregate(ports, input())
      const synthesized = synthesizedRun(result)

      expect(synthesized.runId).toBe(12345)
      expect(synthesized.runUrl).toBe('https://github.com/nerima-games/mc-compose/actions/runs/12345')
      expect(Result.isSuccess(decodeStatusRun(synthesized))).toBe(true)
    } finally {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  })

  it('synthesized run falls back to the synthetic runs/0 identity and decodes outside Actions', async () => {
    const saved = ['GITHUB_RUN_ID', 'GITHUB_REPOSITORY', 'GITHUB_SERVER_URL'].map((name) => [name, process.env[name]] as const)
    for (const [name] of saved) delete process.env[name]
    try {
      const ports: AggregatePorts = {
        ...basePorts(),
        fetchCi: async (repository) => ({
          kind: 'ok',
          repository,
          main: { verdict: 'pass' },
          conformance: { verdict: 'pass' },
        }),
      }
      const result = await aggregate(ports, input())
      const synthesized = synthesizedRun(result)

      expect(synthesized.runId).toBe(0)
      expect(synthesized.runUrl).toBe('https://github.com/nerima-games/mc-compose/actions/runs/0')
      expect(Result.isSuccess(decodeStatusRun(synthesized))).toBe(true)
    } finally {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  })
})
