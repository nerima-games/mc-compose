/**
 * Tests for `scripts/status/aggregate.ts`: injected fetches go in, the thirteen
 * DoD cards and the fetch-failure report come out. No test here touches the
 * network; `build.ts` is where the real fetches are wired.
 */
import { describe, expect, it } from '@effect/vitest'
import { aggregate, type AggregatePorts } from '../../scripts/status/aggregate'
import type { DodResult } from '../../scripts/status/dod-rules'
import { DOD_IDS, ORGANIZATION, REPOSITORIES, SOURCES, type DodId } from '../../scripts/status/registry'
import { NOW, currency, run } from './fixtures'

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
      }),
    }
    const result = await aggregate(ports, input())
    const dod6 = resultOf(result.dods, 6)

    expect(dod6.verdict).toBe('missing')
    expect(dod6.counts.pass).toBe(REPOSITORIES.length)
    expect(dod6.counts.missing).toBe(REPOSITORIES.length)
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

    for (const run of result.runs) {
      expect(JSON.stringify(run)).not.toContain('runs/0')
    }
  })
})
