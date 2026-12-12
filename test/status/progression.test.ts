import { describe, expect, it } from '@effect/vitest'
import { Result } from 'effect'
import { evaluateDods, STALE_AFTER_MS } from '../../scripts/status/dod-rules'
import { isPublishedBy, isRunFromSource, PROGRESSION_CHECK_IDS, SOURCES } from '../../scripts/status/registry'
import { renderHtml } from '../../scripts/status/render'
import { decodeStatusRun } from '../../scripts/status/schema'
import { COMMIT, NOW, OTHER_COMMIT, check, currency, isoAt, run } from './fixtures'

const repo = 'nerima-games/mx-gameplay'
const publisher = { repo, workflow: 'progression' }
const ids = [
  'progression/first-log', 'progression/wooden-pickaxe', 'progression/stone-tools',
  'progression/first-cooked-food', 'progression/first-night', 'progression/first-iron',
  'progression/bed', 'progression/death-risk-shelter', 'progression/death-risk-no-shelter',
  'progression/hostile-damage-before-dusk',
]
const checks = () => ids.map((id) => check(id))
const progressionRun = () => run(checks(), publisher)
const evaluate = (runs: ReturnType<typeof run>[]) => evaluateDods({ runs, currency: currency(), acceptance: undefined })
const dod12 = (runs: ReturnType<typeof run>[]) => {
  const result = evaluate(runs).find((item) => item.dod === 12)
  if (result === undefined) throw new Error('DoD-12 missing')
  return result
}

describe('progression source', () => {
  it('accepts only the manual source as publisher for all ten goals', () => {
    expect(PROGRESSION_CHECK_IDS).toEqual(ids)
    const source = SOURCES.find((item) => item.repo === repo && item.workflow === 'progression')
    expect(source?.location).toEqual({ kind: 'release', url: `https://github.com/${repo}/releases/download/status-progression/status-v1.json` })
    if (source === undefined) throw new Error('progression source missing')
    expect(isRunFromSource(progressionRun(), source)).toBe(true)
    expect(isRunFromSource({ repo, workflow: 'ci' }, source)).toBe(false)
    for (const id of ids) {
      expect(isPublishedBy(id, publisher)).toBe(true)
      expect(isPublishedBy(id, { repo: 'nerima-games/mc-sim', workflow: 'nightly' })).toBe(false)
      expect(isPublishedBy(id, { repo, workflow: 'ci' })).toBe(false)
    }
  })

  it('decodes and counts all goals on the DoD-12 card', () => {
    const measured = progressionRun()
    expect(Result.isSuccess(decodeStatusRun(measured))).toBe(true)
    const dods = evaluate([measured])
    expect(dod12([measured])).toMatchObject({ verdict: 'pass', total: 10, counts: { pass: 10 } })
    const html = renderHtml({ generatedAt: isoAt(NOW), currency: currency(), acceptance: undefined, dods, runs: [measured], unreadable: [], failed: [] })
    expect(html).toContain('data-dod="12" data-verdict="pass"')
    expect(html).toContain('合格 10 / 不合格 0 / 未取得 0 / 測れない 0 / 古い 0')
  })

  it('does not pass when any goal is absent, failing or unmeasurable', () => {
    for (const id of ids) {
      const remaining = checks().filter((item) => item.id !== id)
      expect(dod12([run(remaining, publisher)]).verdict, id).toBe('missing')
      for (const verdict of ['fail', 'unmeasurable'] as const) {
        const changed = checks().map((item) => item.id === id ? { ...item, verdict, reason: 'measurement failed' } : item)
        expect(dod12([run(changed, publisher)]).verdict, `${id} ${verdict}`).toBe(verdict)
      }
    }
  })

  it('rejects duplicate IDs and does not pass stale or unauthorized results', () => {
    const measured = progressionRun()
    expect(Result.isFailure(decodeStatusRun({ ...measured, checks: [...measured.checks, measured.checks[0]] }))).toBe(true)
    expect(dod12([{ ...measured, commit: OTHER_COMMIT }]).verdict).toBe('stale')
    expect(dod12([{ ...measured, checks: checks().map((item) => ({ ...item, measuredAt: isoAt(NOW - STALE_AFTER_MS - 1) })) }]).verdict).toBe('stale')
    expect(dod12([{ ...measured, commit: COMMIT, repo: 'nerima-games/mc-sim', workflow: 'nightly' }]).verdict).toBe('missing')
  })
})
