/**
 * Tests for `scripts/status/dod-rules.ts`: fake results go in, the verdict of
 * each of DoD-1 to DoD-13 comes out.
 *
 * The cases that matter most are the ones where a rule could go green by
 * accident: an empty input, a required check that was never reported, a result
 * measured on an old commit, and an old pass sitting next to a newer failure.
 */
import { describe, expect, it } from '@effect/vitest'
import * as fc from 'fast-check'
import {
  FUTURE_SKEW_MS,
  STALE_AFTER_MS,
  evaluateDods,
  staleReason,
  type AcceptanceDecision,
  type CheckEntry,
  type DodInput,
  type DodResult,
  type DodVerdict,
  type ReleaseAcceptance,
} from '../../scripts/status/dod-rules'
import { DOD_IDS, DOD_REQUIREMENTS, SCREEN_STATES, classifyCheck, type DodId } from '../../scripts/status/registry'
import type { Check, StatusRun } from '../../scripts/status/schema'
import {
  COMMIT,
  FRESH,
  HOUR_MS,
  NOW,
  OTHER_COMMIT,
  VERSION,
  allPassingRuns,
  check,
  currency,
  idsSatisfying,
  isoAt,
  journeyVideo,
  passingCheck,
  run,
} from './fixtures'

const APPROVED: AcceptanceDecision = {
  version: VERSION,
  decidedBy: 'reviewer',
  decidedAt: FRESH,
  state: 'approved',
}

const ACCEPTED: ReleaseAcceptance = { environment: 'present', candidateVersion: VERSION, decisions: [APPROVED] }

const input = (runs: ReadonlyArray<StatusRun>, overrides: Partial<DodInput> = {}): DodInput => ({
  runs,
  currency: currency(),
  acceptance: ACCEPTED,
  ...overrides,
})

const resultOf = (results: ReadonlyArray<DodResult>, dod: DodId): DodResult => {
  const found = results.find((result) => result.dod === dod)
  if (found === undefined) throw new Error(`no result for DoD-${dod}`)
  return found
}

const verdictOf = (dodInput: DodInput, dod: DodId): DodVerdict => resultOf(evaluateDods(dodInput), dod).verdict

/** All passing runs with `replace` applied to one check ID. */
const withCheck = (id: string, replacement: Check | undefined): ReadonlyArray<StatusRun> =>
  allPassingRuns().map((base) => ({
    ...base,
    checks: base.checks.flatMap((existing) => (existing.id === id ? (replacement === undefined ? [] : [replacement]) : [existing])),
  }))

type TieSpec = { readonly verdict: Check['verdict']; readonly qa: number; readonly commit: string; readonly video: boolean }

const DOD_WITH_CHECKS = DOD_IDS.filter((dod) => dod !== 9)

describe('evaluateDods', () => {
  it('returns all thirteen DoD in order, each missing, when nothing was reported', () => {
    const results = evaluateDods(input([], { acceptance: undefined }))

    expect(results.map((result) => result.dod)).toEqual([...DOD_IDS])
    expect(results.map((result) => result.verdict)).toEqual(DOD_IDS.map(() => 'missing'))
    for (const result of results) expect(result.total).toBeGreaterThan(0)
  })

  it('reports every required ID as absent when nothing was reported', () => {
    const result = resultOf(evaluateDods(input([])), 1)

    expect(result.counts.missing).toBe(DOD_REQUIREMENTS[1].requiredIds.length)
    expect(result.issues).toContainEqual({ code: 'absent', id: 'ledger/content/block-types' })
  })

  it('passes all thirteen DoD when every check passes and the release is accepted', () => {
    const results = evaluateDods(input(allPassingRuns()))

    expect(results.map((result) => result.verdict)).toEqual(DOD_IDS.map(() => 'pass'))
    for (const result of results) expect(result.issues).toEqual([])
  })

  it('does not depend on the order of the runs', () => {
    const runs = [
      run([check('ux/1', { verdict: 'fail', measuredAt: isoAt(NOW - 3 * HOUR_MS) })], { runId: 1 }),
      run([check('ux/1', { verdict: 'pass', measuredAt: isoAt(NOW - 2 * HOUR_MS) })], { runId: 2 }),
    ]

    expect(evaluateDods(input(runs))).toEqual(evaluateDods(input([...runs].reverse())))
  })

  describe.each(DOD_WITH_CHECKS)('DoD-%i', (dod) => {
    it('passes when its required checks pass', () => {
      expect(verdictOf(input(allPassingRuns()), dod)).toBe('pass')
    })

    it('is missing, not passing, when only part of its checks were reported', () => {
      const ids = idsSatisfying(dod)
      const partial = [run(ids.slice(0, -1).map(passingCheck))]

      expect(verdictOf(input(partial), dod)).toBe('missing')
    })

    it('fails when one of its checks fails, even if another is missing', () => {
      const ids = idsSatisfying(dod)
      const first = ids[0]
      if (first === undefined) throw new Error('DoD has no checks')
      const failing = [run([check(first, { verdict: 'fail', reason: 'broke' })])]

      expect(verdictOf(input(failing), dod)).toBe('fail')
    })
  })

  describe.each(DOD_WITH_CHECKS)('DoD-%i required IDs', (dod) => {
    it('are all required: dropping any one makes the DoD missing', () => {
      for (const id of DOD_REQUIREMENTS[dod].requiredIds) {
        const result = resultOf(evaluateDods(input(withCheck(id, undefined))), dod)
        expect(result.verdict, `DoD-${dod} without ${id}`).toBe('missing')
        expect(result.issues).toContainEqual({ code: 'absent', id })
      }
    })
  })

  it('shows a reported `missing` check as missing', () => {
    const runs = withCheck('ux/3', check('ux/3', { verdict: 'missing', reason: 'not written yet' }))

    expect(verdictOf(input(runs), 11)).toBe('missing')
  })

  it('shows an unmeasurable check as unmeasurable and never as a pass', () => {
    const runs = withCheck('perf/R2', check('perf/R2', { verdict: 'unmeasurable', reason: 'no SwiftShader' }))

    expect(verdictOf(input(runs), 5)).toBe('unmeasurable')
  })

  it('carries the check reason on the issue for fail and unmeasurable', () => {
    const failing = resultOf(evaluateDods(input(withCheck('ux/1', check('ux/1', { verdict: 'fail', reason: 'broke' })))), 11)
    expect(failing.issues).toContainEqual({ code: 'check', id: 'ux/1', verdict: 'fail', reason: 'broke' })

    const unmeasurable = resultOf(evaluateDods(input(withCheck('perf/R2', check('perf/R2', { verdict: 'unmeasurable', reason: 'no SwiftShader' })))), 5)
    expect(unmeasurable.issues).toContainEqual({ code: 'check', id: 'perf/R2', verdict: 'unmeasurable', reason: 'no SwiftShader' })
  })

  it('ranks fail above missing above unmeasurable above stale', () => {
    const stale = check('ux/1', { measuredAt: isoAt(NOW - STALE_AFTER_MS - 1) })
    const unmeasurable = check('ux/2', { verdict: 'unmeasurable', reason: 'x' })
    const missing = check('ux/3', { verdict: 'missing' })
    const failing = check('ux/4', { verdict: 'fail' })
    const ladder = (...replacements: ReadonlyArray<Check>): DodVerdict => {
      const runs = allPassingRuns().map((base) => ({
        ...base,
        checks: base.checks.map((existing) => replacements.find((candidate) => candidate.id === existing.id) ?? existing),
      }))
      return verdictOf(input(runs), 11)
    }

    expect(ladder(stale)).toBe('stale')
    expect(ladder(stale, unmeasurable)).toBe('unmeasurable')
    expect(ladder(stale, unmeasurable, missing)).toBe('missing')
    expect(ladder(stale, unmeasurable, missing, failing)).toBe('fail')
  })

  describe('which result speaks for a check ID', () => {
    it('lets a newer failure override an older pass', () => {
      const runs = [
        ...withCheck('ux/1', undefined),
        run([check('ux/1', { measuredAt: isoAt(NOW - 5 * HOUR_MS) })], { runId: 1 }),
        run([check('ux/1', { verdict: 'fail', measuredAt: isoAt(NOW - HOUR_MS) })], { runId: 2 }),
      ]

      expect(verdictOf(input(runs), 11)).toBe('fail')
    })

    it('lets a newer pass override an older failure', () => {
      const runs = [
        ...withCheck('ux/1', undefined),
        run([check('ux/1', { verdict: 'fail', measuredAt: isoAt(NOW - 5 * HOUR_MS) })], { runId: 1 }),
        run([check('ux/1', { measuredAt: isoAt(NOW - HOUR_MS) })], { runId: 2 }),
      ]

      expect(verdictOf(input(runs), 11)).toBe('pass')
    })

    it('breaks a tie on measurement time by the later run, then the larger run ID', () => {
      const same = isoAt(NOW - HOUR_MS)
      const laterFinish = [
        run([check('ux/1', { measuredAt: same })], { runId: 9, finishedAt: isoAt(NOW - 10 * 60 * 1000) }),
        run([check('ux/1', { verdict: 'fail', measuredAt: same })], { runId: 1, finishedAt: isoAt(NOW - 20 * 60 * 1000) }),
      ]
      const largerRunId = [
        run([check('ux/1', { measuredAt: same })], { runId: 1 }),
        run([check('ux/1', { verdict: 'fail', measuredAt: same })], { runId: 2 }),
      ]
      const others = allPassingRuns().map((base) => ({ ...base, checks: base.checks.filter((existing) => existing.id !== 'ux/1') }))

      expect(verdictOf(input([...others, ...laterFinish]), 11)).toBe('pass')
      expect(verdictOf(input([...others, ...largerRunId]), 11)).toBe('fail')
      expect(verdictOf(input([...others, ...[...largerRunId].reverse()]), 11)).toBe('fail')
    })
  })

  describe('results that tie on every ranking key', () => {
    const tied = (verdict: Check['verdict'], runId = 1): StatusRun =>
      run([check('ux/1', { verdict, measuredAt: FRESH })], { runId, finishedAt: FRESH })
    const others = allPassingRuns().map((base) => ({ ...base, checks: base.checks.filter((existing) => existing.id !== 'ux/1') }))

    it('picks the worse verdict, whichever run comes first', () => {
      expect(verdictOf(input([...others, tied('pass'), tied('fail')]), 11)).toBe('fail')
      expect(verdictOf(input([...others, tied('fail'), tied('pass')]), 11)).toBe('fail')
      expect(verdictOf(input([...others, tied('pass'), tied('missing')]), 11)).toBe('missing')
      expect(verdictOf(input([...others, tied('missing'), tied('pass')]), 11)).toBe('missing')
    })

    it('ranks fail above missing above unmeasurable above pass', () => {
      const verdicts = ['pass', 'unmeasurable', 'missing', 'fail'] as const
      const expected = { pass: 'pass', unmeasurable: 'unmeasurable', missing: 'missing', fail: 'fail' } as const
      for (const [index, better] of verdicts.entries()) {
        for (const worse of verdicts.slice(index + 1)) {
          const pair = [tied(better), tied(worse)]
          expect(verdictOf(input([...others, ...pair]), 11)).toBe(expected[worse])
          expect(verdictOf(input([...others, ...[...pair].reverse()]), 11)).toBe(expected[worse])
        }
      }
    })

    it('gives the same results for every ordering of tied runs (property)', () => {
      const spec = fc.record({
        verdict: fc.constantFrom('pass', 'fail', 'missing', 'unmeasurable'),
        qa: fc.integer({ min: 0, max: 2 }),
        commit: fc.constantFrom(COMMIT, OTHER_COMMIT),
        video: fc.boolean(),
      })
      const scenario = fc
        .array(spec, { minLength: 2, maxLength: 5 })
        .chain((specs) =>
          fc
            .shuffledSubarray(
              specs.map((_unused, index) => index),
              { minLength: specs.length, maxLength: specs.length },
            )
            .map((order) => ({ specs, order })),
        )
      const toRun = (item: TieSpec): StatusRun =>
        run(
          [
            check('journey/full', {
              verdict: item.verdict,
              evidence: item.video ? [journeyVideo] : [],
              measuredAt: FRESH,
              ...(item.verdict === 'unmeasurable' ? { reason: 'x' } : {}),
            }),
          ],
          { runId: 1, finishedAt: FRESH, stateChangingQaCommands: item.qa, commit: item.commit },
        )
      const base = withCheck('journey/full', undefined)

      fc.assert(
        fc.property(scenario, ({ specs, order }) => {
          const forward = evaluateDods(input([...base, ...specs.map(toRun)]))
          const shuffled = evaluateDods(input([...base, ...order.flatMap((index) => specs.slice(index, index + 1)).map(toRun)]))
          expect(shuffled).toEqual(forward)
        }),
        { numRuns: 200 },
      )
    })
  })

  describe('results published by the wrong source', () => {
    const audioRun = (checks: ReadonlyArray<Check>): StatusRun => run(checks, { repo: 'nerima-games/mc-audio', workflow: 'ci', runId: 21 })

    it('counts T0 performance results and reports nightly and release results as ignored', () => {
      for (const [id, dod] of [['perf/R1', 5], ['perf/R2', 5], ['perf/R3', 5], ['perf/R4', 5], ['perf/R5', 5], ['perf/R6', 7]] as const) {
        const rejected = ['nightly', 'release'].map((workflow) => run([check(id)], { workflow }))
        const missing = resultOf(evaluateDods(input([...withCheck(id, undefined), ...rejected])), dod)
        expect(missing.verdict, id).toBe('missing')
        for (const workflow of ['nightly', 'release']) {
          expect(missing.issues).toContainEqual({ code: 'unauthorized-publisher', id, repo: 'nerima-games/mc-host-web', workflow })
        }
        const accepted = resultOf(evaluateDods(input([...withCheck(id, undefined), ...rejected, run([check(id)], { workflow: 't0' })])), dod)
        expect(accepted.verdict, id).toBe('pass')
      }
    })

    it('does not count journey/full from mc-audio, and says it was ignored', () => {
      const runs = [...withCheck('journey/full', undefined), audioRun([check('journey/full', { evidence: [journeyVideo] })])]
      const result = resultOf(evaluateDods(input(runs)), 4)

      expect(result.verdict).toBe('missing')
      expect(result.issues).toContainEqual({ code: 'absent', id: 'journey/full' })
      expect(result.issues).toContainEqual({
        code: 'unauthorized-publisher',
        id: 'journey/full',
        repo: 'nerima-games/mc-audio',
        workflow: 'ci',
      })
    })

    it('does not count journey/full from another workflow of mc-host-web', () => {
      const runs = [
        ...withCheck('journey/full', undefined),
        run([check('journey/full', { evidence: [journeyVideo] })], { workflow: 'nightly', runId: 22 }),
      ]

      expect(verdictOf(input(runs), 4)).toBe('missing')
    })

    it('lets an unauthorized failure neither fail nor complete a DoD', () => {
      const runs = [...allPassingRuns(), audioRun([check('journey/full', { verdict: 'fail' })])]

      expect(verdictOf(input(runs), 4)).toBe('pass')
    })

    it('does not let a newer unauthorized result replace an authorized one', () => {
      const newer = audioRun([check('journey/full', { verdict: 'fail', evidence: [journeyVideo], measuredAt: isoAt(NOW - 60 * 1000) })])

      expect(verdictOf(input([...allPassingRuns(), newer]), 4)).toBe('pass')
    })
  })

  describe('checks the registry does not know', () => {
    it('ignores an unregistered ID, so it cannot fail or complete a DoD', () => {
      const runs = [...allPassingRuns(), run([check('ux/13', { verdict: 'fail' })], { runId: 7 })]

      expect(verdictOf(input(runs), 11)).toBe('pass')
    })

    it('ignores a check whose group does not match its ID, so it cannot stand in for the real one', () => {
      const wrongGroup = check('ux/2', { group: 'journey' })
      const runs = withCheck('ux/2', wrongGroup)

      expect(verdictOf(input(runs), 11)).toBe('missing')
    })
  })

  describe('DoD-1', () => {
    it('reports each missing or failed package CI issue once', () => {
      const empty = resultOf(evaluateDods(input([])), 1)
      const missing = empty.issues.filter((issue) => issue.code === 'absent' && issue.id === 'ci/mc-worldgen/main')
      expect(missing).toHaveLength(1)
      expect(empty.issues).toHaveLength(109)

      const failed = resultOf(evaluateDods(input([run([check('ci/mc-worldgen/main', { verdict: 'fail' })])])), 1)
      const failures = failed.issues.filter((issue) => issue.code === 'check' && issue.id === 'ci/mc-worldgen/main')
      expect(failures).toHaveLength(1)
      expect(failed.counts.fail).toBe(11)
      expect(failed.total).toBe(94)
    })

    it('marks only the row depending on a missing package CI as missing', () => {
      const runs = withCheck('ci/mc-compose/main', undefined)
      const result = resultOf(evaluateDods(input(runs)), 1)
      expect(result.counts).toEqual({ pass: 93, fail: 0, missing: 1, unmeasurable: 0, stale: 0 })
      expect(result.issues).toEqual([{ code: 'absent', id: 'ci/mc-compose/main' }])
      expect(runs.flatMap((item) => item.checks).find((item) => item.id === 'ledger/gap/modding')?.verdict).toBe('pass')
    })

    it('requires both package CIs when only one is missing', () => {
      const runs = withCheck('ci/mc-kernel/main', undefined)
      const checks = runs.flatMap((item) => item.checks)
      expect(checks.find((item) => item.id === 'ledger/content/biomes')?.verdict).toBe('pass')
      expect(checks.find((item) => item.id === 'ci/mc-worldgen/main')?.verdict).toBe('pass')
      const result = resultOf(evaluateDods(input(runs)), 1)
      expect(result.counts).toEqual({ pass: 90, fail: 0, missing: 4, unmeasurable: 0, stale: 0 })
      expect(result.issues).toEqual([{ code: 'absent', id: 'ci/mc-kernel/main' }])
    })

    it('requires both the host ledger and every package CI for each ordinary row', () => {
      const host = run([check('ledger/content/biomes')], { repo: 'nerima-games/mc-host-web', workflow: 'ci' })
      const kernel = run([check('ci/mc-kernel/main')])
      const worldgen = run([check('ci/mc-worldgen/main', { verdict: 'fail' })])
      const result = resultOf(evaluateDods(input([host, kernel, worldgen])), 1)
      expect(result.total).toBe(94)
      expect(result.counts.fail).toBe(11)
      expect(result.counts.missing).toBe(83)
      expect(result.issues).toContainEqual({ code: 'check', id: 'ci/mc-worldgen/main', verdict: 'fail' })
    })

    it('rejects an unauthorized publisher and a stale host commit', () => {
      const id = 'ledger/content/biomes'
      const wrong = run([check(id)], { repo: 'nerima-games/mc-kernel', workflow: 'ci' })
      const stale = run([check(id)], { repo: 'nerima-games/mc-host-web', workflow: 'ci', commit: OTHER_COMMIT })
      const packages = [run([check('ci/mc-kernel/main'), check('ci/mc-worldgen/main')])]
      const wrongResult = resultOf(evaluateDods(input([wrong, ...packages])), 1)
      expect(wrongResult.issues).toContainEqual({ code: 'unauthorized-publisher', id, repo: wrong.repo, workflow: wrong.workflow })
      expect(wrongResult.issues).toContainEqual({ code: 'absent', id })
      const staleResult = resultOf(evaluateDods(input([stale, ...packages])), 1)
      expect(staleResult.counts.stale).toBe(1)
    })

    it.each(['pass', 'fail', 'missing', 'unmeasurable'] as const)('uses the exception verdict %s', (verdict) => {
      const id = 'ledger/performance/test-suite-count'
      const result = resultOf(evaluateDods(input([run([check(id, { verdict })])])), 1)
      expect(result.counts[verdict]).toBe(verdict === 'missing' ? 94 : 1)
      expect(result.total).toBe(94)
    })

    it.each([
      ['content/item-types', 'mc-kernel'],
      ['content/recipes', 'mc-kernel'],
      ['perf/fr-1.1', 'mc-compose'],
      ['perf/fr-2.2', 'mc-worldgen'],
      ['perf/fr-4.2', 'mc-worldgen'],
      ['performance/test-suite-count', 'mc-compose'],
    ])('accepts the exception %s only from %s CI without host or package CI', (row, repo) => {
      const id = `ledger/${row}`
      const accepted = run([check(id)], { repo: `nerima-games/${repo}`, workflow: 'ci' })
      const rejected = run([check(id)], { repo: 'nerima-games/mc-host-web', workflow: 'ci' })
      const good = resultOf(evaluateDods(input([accepted])), 1)
      const bad = resultOf(evaluateDods(input([rejected])), 1)
      expect(good.counts.pass).toBe(1)
      expect(good.total).toBe(94)
      expect(bad.counts.pass).toBe(0)
      expect(bad.issues).toContainEqual({ code: 'absent', id })
    })

    it('marks an ordinary row stale when a package CI ran on an old commit', () => {
      const host = run([check('ledger/crafting/anvil')])
      const ci = run([check('ci/mc-server/main')])
      const oldCi = currency({ ciHeads: { ...currency().ciHeads, 'nerima-games/mc-server': OTHER_COMMIT } })
      const result = resultOf(evaluateDods(input([host, ci], { currency: oldCi })), 1)
      expect(result.counts.stale).toBe(1)
      expect(result.total).toBe(94)
      expect(result.issues).toContainEqual({ code: 'check', id: 'ci/mc-server/main', verdict: 'stale' })
    })

    it('counts the unreported test-suite exception as missing', () => {
      const result = resultOf(evaluateDods(input([])), 1)
      expect(result.total).toBe(94)
      expect(result.issues).toContainEqual({ code: 'absent', id: 'ledger/performance/test-suite-count' })
    })

    it('does not count the rows that are out of scope', () => {
      const runs = [
        ...allPassingRuns(),
        run(
          [
            'ledger/multiplayer/dedicated-server',
            'ledger/extension/wither',
            'ledger/perf/fr-4.5',
            'ledger/perf/fr-4.6',
          ].map((id) => check(id, { verdict: 'fail' })),
          { runId: 8 },
        ),
      ]

      expect(verdictOf(input(runs), 1)).toBe('pass')
    })

    it('requires the 94 in-scope rows', () => {
      expect(DOD_REQUIREMENTS[1].requiredIds).toHaveLength(94)
    })
  })

  describe('DoD-4', () => {
    const journey = (overrides: Partial<Check>, runOverrides: Partial<StatusRun> = {}): ReadonlyArray<StatusRun> => [
      ...withCheck('journey/full', undefined),
      run([check('journey/full', { evidence: [journeyVideo], ...overrides })], { runId: 5, ...runOverrides }),
    ]

    it('passes for a clean journey with a recording', () => {
      expect(verdictOf(input(journey({})), 4)).toBe('pass')
    })

    it('does not count a journey that used QA state changes', () => {
      const result = resultOf(evaluateDods(input(journey({}, { stateChangingQaCommands: 2 }))), 4)

      expect(result.verdict).toBe('fail')
      expect(result.issues).toContainEqual({ code: 'qa-state-changes', id: 'journey/full', count: 2 })
    })

    it('does not count a journey without a video', () => {
      const withoutVideo = resultOf(evaluateDods(input(journey({ evidence: [{ kind: 'image', path: 'a.png' }] }))), 4)

      expect(withoutVideo.verdict).toBe('fail')
      expect(withoutVideo.issues).toContainEqual({ code: 'no-video', id: 'journey/full' })
    })

    it('judges the QA count of the run that holds the newest result', () => {
      const runs = [
        run([check('journey/full', { evidence: [journeyVideo], measuredAt: isoAt(NOW - 5 * HOUR_MS) })], { runId: 1 }),
        run([check('journey/full', { evidence: [journeyVideo], measuredAt: isoAt(NOW - HOUR_MS) })], {
          runId: 2,
          stateChangingQaCommands: 1,
        }),
      ]
      const others = withCheck('journey/full', undefined)

      expect(verdictOf(input([...others, ...runs]), 4)).toBe('fail')
    })

    it('reports a failed journey through the check, not through the QA rules', () => {
      const result = resultOf(evaluateDods(input(journey({ verdict: 'fail' }))), 4)

      expect(result.verdict).toBe('fail')
      expect(result.issues).toEqual([{ code: 'check', id: 'journey/full', verdict: 'fail' }])
    })
  })

  describe('DoD-8', () => {
    const smoke = (runOverrides: Partial<StatusRun>): ReadonlyArray<StatusRun> => [
      ...withCheck('live/smoke', undefined),
      run([check('live/smoke')], { runId: 6, repo: 'nerima-games/mc-host-web', ...runOverrides }),
    ]

    it('passes for a smoke test of the published version', () => {
      expect(verdictOf(input(smoke({})), 8)).toBe('pass')
    })

    it('is stale for a smoke test of another version', () => {
      expect(verdictOf(input(smoke({ version: '1.2.4' })), 8)).toBe('stale')
    })

    it('is stale when nothing is published, so a green card needs a published version', () => {
      const dodInput = input(smoke({}), { currency: currency({ publishedVersion: undefined }) })

      expect(verdictOf(dodInput, 8)).toBe('stale')
    })

    it('compares a live check with the published version, not with main', () => {
      const dodInput = input(smoke({ commit: OTHER_COMMIT }))

      expect(verdictOf(dodInput, 8)).toBe('pass')
    })
  })

  describe('DoD-10 and DoD-13 coverage', () => {
    it('is missing when one language and size of one state has no check', () => {
      const lastShot = 'screen/S34/shear/en/844'
      const result = resultOf(evaluateDods(input(withCheck(lastShot, undefined))), 13)

      expect(result.verdict).toBe('missing')
      expect(result.issues).toContainEqual({ code: 'absent', id: lastShot })
    })

    it('is missing when each screen has only its default Japanese 1280 photograph and an audit item passes', () => {
      const onlyDefaults = [
        ...Object.keys(SCREEN_STATES).map((screen) => passingCheck(`screen/${screen}/default/ja/1280`)),
        passingCheck('audit/sample-0'),
      ]
      const result = resultOf(evaluateDods(input([run(onlyDefaults, { runId: 31 })])), 13)

      expect(result.verdict).toBe('missing')
      expect(result.counts.missing).toBeGreaterThan(Object.keys(SCREEN_STATES).length)
    })

    it('requires 41 audit checks', () => {
      expect(DOD_REQUIREMENTS[13].requiredIds.filter((id) => id.startsWith('audit/'))).toHaveLength(41)
    })

    it('accepts an extra state of one screen and still requires the listed ones', () => {
      const extra = run(['recipeBook', 'inventory'].map((state) => passingCheck(`screen/S09/${state}/ja/1280`)), { runId: 11 })

      expect(verdictOf(input([...allPassingRuns(), extra]), 13)).toBe('pass')
    })

    it('fails when any screen fails', () => {
      const runs = [...allPassingRuns(), run([check('screen/S02/extra/en/844', { verdict: 'fail' })], { runId: 12 })]

      expect(verdictOf(input(runs), 13)).toBe('fail')
    })

    it('is missing when no audio recording check was reported', () => {
      expect(verdictOf(input(withCheck('audio/recording/sample-0', undefined)), 10)).toBe('missing')
    })

    it('fails DoD-10 when any audio check fails, including ones no rule names', () => {
      const runs = [...allPassingRuns(), run([check('audio/oscillator/main-path', { verdict: 'fail' })], { runId: 13 })]

      expect(verdictOf(input(runs), 10)).toBe('fail')
    })
  })

  describe('DoD-9', () => {
    const accept = (acceptance: ReleaseAcceptance | undefined): DodVerdict => verdictOf(input([], { acceptance }), 9)
    const decision = (overrides: Partial<AcceptanceDecision>): AcceptanceDecision => ({ ...APPROVED, ...overrides })

    it('says nothing is approved while the API has not been read or the environment does not exist', () => {
      expect(accept(undefined)).toBe('missing')
      expect(accept({ environment: 'absent' })).toBe('missing')
      expect(resultOf(evaluateDods(input([], { acceptance: { environment: 'absent' } })), 9).issues).toEqual([
        { code: 'no-acceptance-environment' },
      ])
    })

    it('is missing without a candidate version or without a decision on it', () => {
      expect(accept({ environment: 'present', candidateVersion: undefined, decisions: [APPROVED] })).toBe('missing')
      expect(accept({ environment: 'present', candidateVersion: VERSION, decisions: [] })).toBe('missing')
      expect(accept({ environment: 'present', candidateVersion: VERSION, decisions: [decision({ state: 'rejected', version: '9.9.9' })] })).toBe(
        'missing',
      )
    })

    it('passes when the candidate version is approved', () => {
      expect(accept(ACCEPTED)).toBe('pass')
    })

    it('is stale when only another version was approved', () => {
      const other = { environment: 'present', candidateVersion: VERSION, decisions: [decision({ version: '1.2.2' })] } as const

      expect(accept(other)).toBe('stale')
    })

    it('fails when the candidate was rejected', () => {
      const rejected = { environment: 'present', candidateVersion: VERSION, decisions: [decision({ state: 'rejected' })] } as const

      expect(accept(rejected)).toBe('fail')
    })

    it('fails on any rejection of the candidate, whatever the order or the times of the decisions', () => {
      const early = isoAt(NOW - 3 * HOUR_MS)
      const late = isoAt(NOW - HOUR_MS)
      const approval = (decidedAt: string) => decision({ decidedAt })
      const rejection = (decidedAt: string) => decision({ decidedAt, state: 'rejected' })
      const acceptance = (decisions: ReadonlyArray<AcceptanceDecision>): ReleaseAcceptance => ({
        environment: 'present',
        candidateVersion: VERSION,
        decisions,
      })
      const cases = [
        [approval(early), rejection(late)],
        [rejection(early), approval(late)],
        [approval(early), rejection(early)],
      ]

      for (const decisions of cases) {
        expect(accept(acceptance(decisions))).toBe('fail')
        expect(accept(acceptance([...decisions].reverse()))).toBe('fail')
      }
    })

    it('ignores a rejection of another version when the candidate was approved', () => {
      const acceptance: ReleaseAcceptance = {
        environment: 'present',
        candidateVersion: VERSION,
        decisions: [decision({}), decision({ version: '1.2.2', state: 'rejected' })],
      }

      expect(accept(acceptance)).toBe('pass')
    })

    it('is missing, with the reason kept apart from a missing environment, when the API could not be read', () => {
      const unreadable: ReleaseAcceptance = { environment: 'unreadable', reason: 'GitHub API /x: HTTP 403' }

      expect(accept(unreadable)).toBe('missing')
      expect(resultOf(evaluateDods(input([], { acceptance: unreadable })), 9).issues).toEqual([
        { code: 'acceptance-unreadable', reason: 'GitHub API /x: HTTP 403' },
      ])
    })
  })
})

describe('staleReason', () => {
  const entryFor = (id: string, runOverrides: Partial<StatusRun>, checkOverrides: Partial<Check> = {}): CheckEntry => {
    const measured = check(id, checkOverrides)
    const classification = classifyCheck(measured)
    if (classification.kind !== 'registered') throw new Error(`${id} is not registered`)
    return { run: run([measured], runOverrides), check: measured, registration: classification.registration }
  }
  const at = (epochMs: number): Partial<Check> => ({ measuredAt: isoAt(epochMs) })

  it('keeps a result that is exactly 48 hours old and stales it one millisecond later', () => {
    expect(staleReason(entryFor('ux/1', {}, at(NOW - STALE_AFTER_MS)), currency())).toBeUndefined()
    expect(staleReason(entryFor('ux/1', {}, at(NOW - STALE_AFTER_MS - 1)), currency())).toBe('age')
  })

  it('stales a result measured on a commit other than the current main of its repository', () => {
    expect(staleReason(entryFor('ux/1', { commit: OTHER_COMMIT }), currency())).toBe('commit')
  })

  it('compares with the main of the repository that produced the run, not another one', () => {
    const entry = entryFor('ux/1', { repo: 'nerima-games/mc-kernel' })

    expect(staleReason(entry, currency())).toBeUndefined()
    expect(staleReason(entry, currency({ mainCommits: { 'nerima-games/mc-kernel': OTHER_COMMIT } }))).toBe('commit')
  })

  it('stales a result when the current main of its repository is unknown', () => {
    expect(staleReason(entryFor('ux/1', {}), currency({ mainCommits: {} }))).toBe('commit')
  })

  describe('a ci/* check (D-10)', () => {
    const KERNEL = 'nerima-games/mc-kernel'
    const ciEntry = (measuredAt: number = NOW): CheckEntry =>
      entryFor('ci/mc-kernel/main', { repo: 'nerima-games/mc-compose', workflow: 'status-site' }, at(measuredAt))

    it('is current when the CI run head is the main of the repository the ID names', () => {
      expect(staleReason(ciEntry(), currency())).toBeUndefined()
    })

    it('stales a run head that is not the main, even when the run just finished', () => {
      expect(staleReason(ciEntry(), currency({ ciHeads: { [KERNEL]: OTHER_COMMIT } }))).toBe('commit')
    })

    it('has no age limit: a run 30 days old on the current main stays current', () => {
      expect(staleReason(ciEntry(NOW - 30 * 24 * HOUR_MS), currency())).toBeUndefined()
    })

    it('compares the repository of the ID, not the repository of the synthesized run', () => {
      const mismatchedKernelOnly = currency({ mainCommits: { ...currency().mainCommits, [KERNEL]: OTHER_COMMIT } })

      expect(staleReason(ciEntry(), mismatchedKernelOnly)).toBe('commit')
    })

    it('stales when the run head or the main is unknown', () => {
      expect(staleReason(ciEntry(), currency({ ciHeads: {} }))).toBe('commit')
      expect(staleReason(ciEntry(), currency({ mainCommits: {} }))).toBe('commit')
    })

    it('still stales a result dated in the future', () => {
      expect(staleReason(ciEntry(NOW + FUTURE_SKEW_MS + 1), currency())).toBe('future')
    })
  })

  it('stales a live result measured on another version, or when no version is published', () => {
    expect(staleReason(entryFor('live/smoke', {}), currency())).toBeUndefined()
    expect(staleReason(entryFor('live/smoke', { version: '9.9.9' }), currency())).toBe('version')
    expect(staleReason(entryFor('live/smoke', {}), currency({ publishedVersion: undefined }))).toBe('version')
  })

  it('accepts a small clock skew into the future and stales a larger one', () => {
    expect(staleReason(entryFor('ux/1', {}, at(NOW + FUTURE_SKEW_MS)), currency())).toBeUndefined()
    expect(staleReason(entryFor('ux/1', {}, at(NOW + FUTURE_SKEW_MS + 1)), currency())).toBe('future')
  })

  it('stales a timestamp it cannot read instead of treating it as fresh', () => {
    expect(staleReason(entryFor('ux/1', {}, { measuredAt: 'not a date' }), currency())).toBe('age')
  })
})
