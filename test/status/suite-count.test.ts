import { readFileSync } from 'node:fs'
import { describe, expect, it } from '@effect/vitest'
import * as fc from 'fast-check'
import { REPOSITORIES, classifyCheck, isPublishedBy } from '../../scripts/status/registry'
import { checksFromReport, INTERRUPT_TEST, suiteCount } from '../../scripts/status/suite-count'
import { check, FRESH, run } from './fixtures'

const inputs = (tests: number, files: number, e2e: number) => Object.fromEntries(REPOSITORIES.map((repo) => [repo, run([
  check(`ci/count/tests/${repo}`, { value: tests, unit: 'tests' }),
  check(`ci/count/files/${repo}`, { value: files, unit: 'files' }),
  ...(repo === 'mc-host-web' ? [check('ci/count/e2e/mc-host-web', { value: e2e, unit: 'tests' })] : []),
], { repo: `nerima-games/${repo}`, workflow: 'ci' })]))

describe('suite counts', () => {
  it('registers each producer without changing DoD-6', () => {
    expect(classifyCheck({ id: 'ci/count/e2e/mc-host-web', group: 'ci' })).toEqual({ kind: 'registered', registration: { group: 'ci', dods: [] } })
    expect(isPublishedBy('ci/count/e2e/mc-host-web', { repo: 'nerima-games/mc-host-web', workflow: 'ci' })).toBe(true)
    for (const repo of REPOSITORIES) {
      for (const kind of ['tests', 'files']) {
        const id = `ci/count/${kind}/${repo}`
        expect(classifyCheck({ id, group: 'ci' })).toEqual({ kind: 'registered', registration: { group: 'ci', dods: [] } })
        expect(isPublishedBy(id, { repo: `nerima-games/${repo}`, workflow: 'ci' })).toBe(true)
        expect(isPublishedBy(id, { repo: 'nerima-games/other', workflow: 'ci' })).toBe(false)
      }
    }
  })

  it('requires every producer and rejects malformed counts', () => {
    expect(suiteCount({}, FRESH).verdict).toBe('missing')
    expect(suiteCount(inputs(Number.MAX_SAFE_INTEGER, 1, 0), FRESH).verdict).toBe('missing')
    for (const repo of REPOSITORIES) {
      const all = inputs(2, 1, 3)
      delete all[repo]
      expect(suiteCount(all, FRESH).verdict).toBe('missing')
    }
    const all = inputs(2, 1, 3)
    all['mc-server'] = run([check('ci/count/tests/mc-server', { value: -1, unit: 'tests' }), check('ci/count/files/mc-server', { value: 1, unit: 'files' })], { repo: 'nerima-games/mc-server', workflow: 'ci' })
    expect(suiteCount(all, FRESH).verdict).toBe('missing')
  })

  it('rejects wrong producers, units and invalid runs', () => {
    const id = 'ci/count/tests/mc-server'
    const valid = check(id, { value: 2, unit: 'tests' })
    const file = check('ci/count/files/mc-server', { value: 1, unit: 'files' })
    for (const bad of [
      run([valid, file], { repo: 'nerima-games/mc-kernel', workflow: 'ci' }),
      run([{ ...valid, unit: 'files' }, file], { repo: 'nerima-games/mc-server', workflow: 'ci' }),
      run([valid, valid, file], { repo: 'nerima-games/mc-server', workflow: 'ci' }),
    ]) {
      const all = inputs(2, 1, 3)
      all['mc-server'] = bad
      expect(suiteCount(all, FRESH).verdict).toBe('missing')
    }
  })

  it('requires the host E2E count', () => {
    const all = inputs(2, 1, 3)
    all['mc-host-web'] = run([
      check('ci/count/tests/mc-host-web', { value: 2, unit: 'tests' }),
      check('ci/count/files/mc-host-web', { value: 1, unit: 'files' }),
    ], { repo: 'nerima-games/mc-host-web', workflow: 'ci' })
    expect(suiteCount(all, FRESH).verdict).toBe('missing')
  })

  it.each([
    ['failed verdict', { verdict: 'fail' }],
    ['wrong group', { group: 'content' }],
  ] as const)('rejects a unit count with %s', (_name, override) => {
    const all = inputs(2, 1, 3)
    all['mc-server'] = run([
      check('ci/count/tests/mc-server', { value: 2, unit: 'tests', ...override }),
      check('ci/count/files/mc-server', { value: 1, unit: 'files' }),
    ], { repo: 'nerima-games/mc-server', workflow: 'ci' })
    expect(suiteCount(all, FRESH).verdict).toBe('missing')
  })

  it('rejects counts from the wrong workflow', () => {
    const all = inputs(2, 1, 3)
    all['mc-server'] = run([
      check('ci/count/tests/mc-server', { value: 2, unit: 'tests' }),
      check('ci/count/files/mc-server', { value: 1, unit: 'files' }),
    ], { repo: 'nerima-games/mc-server', workflow: 'nightly' })
    expect(suiteCount(all, FRESH).verdict).toBe('missing')
  })

  it('adds unit and host E2E passes and records file counts', () => {
    fc.assert(fc.property(fc.uniqueArray(fc.integer({ min: 1, max: 1000 }), { minLength: 17, maxLength: 17 }), fc.integer({ min: 0, max: 100 }), (counts, e2e) => {
      const all = Object.fromEntries(REPOSITORIES.map((repo, index) => {
        const value = counts[index]
        if (value === undefined) throw new Error('missing generated count')
        return [repo, run([
          check(`ci/count/tests/${repo}`, { value, unit: 'tests' }),
          check(`ci/count/files/${repo}`, { value: value + 1, unit: 'files' }),
          ...(repo === 'mc-host-web' ? [check('ci/count/e2e/mc-host-web', { value: e2e, unit: 'tests' })] : []),
        ], { repo: `nerima-games/${repo}`, workflow: 'ci' })]
      }))
      const result = suiteCount(all, FRESH)
      expect(result.verdict).toBe('pass')
      expect(result.value).toBe(counts.reduce((sum, count) => sum + count, e2e))
      expect(result.reason).toContain(`unit files: ${counts.reduce((sum, count) => sum + count + 1, 0)}`)
    }))
  })

  it('counts only passed unit tests and excludes the integration directory', () => {
    const checks = checksFromReport({ testResults: [
      { name: '/repo/test/unit.test.ts', assertionResults: [{ title: 'a', status: 'passed' }, { title: 'b', status: 'failed' }] },
      { name: '/repo/test/e2e/integration.test.ts', assertionResults: [{ title: 'c', status: 'passed' }] },
    ] }, FRESH)
    expect(checks[1]?.value).toBe(1)
    expect(checks[2]?.value).toBe(1)
  })

  it('uses the interruption test name from composition.test.ts', () => {
    const source = readFileSync(new URL('../composition.test.ts', import.meta.url), 'utf8')
    expect(source).toContain(`it.effect('${INTERRUPT_TEST}'`)
  })

  it('uses the named interruption result and never passes an absent or failed test', () => {
    const report = (status: string) => ({ testResults: [{ name: '/repo/test/composition.test.ts', assertionResults: [{ title: INTERRUPT_TEST, status }] }] })
    expect(checksFromReport(report('passed'), FRESH)[0]?.verdict).toBe('pass')
    expect(checksFromReport(report('failed'), FRESH)[0]?.verdict).toBe('fail')
    expect(checksFromReport({ testResults: [{ name: '/repo/test/other.test.ts', assertionResults: [{ title: INTERRUPT_TEST, status: 'passed' }] }] }, FRESH)[0]?.verdict).toBe('fail')
    const empty = checksFromReport({ testResults: [] }, FRESH)
    expect(empty[0]?.verdict).toBe('fail')
    expect(empty[1]?.verdict).toBe('missing')
    expect(empty[2]?.verdict).toBe('missing')
    const incomplete = checksFromReport({ testResults: [{ name: '/repo/test/broken.test.ts', assertionResults: [] }] }, FRESH)
    expect(incomplete[1]?.verdict).toBe('missing')
  })
})
