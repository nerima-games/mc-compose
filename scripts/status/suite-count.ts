import { Result } from 'effect'
import { ORGANIZATION, REPOSITORIES, type Repository } from './registry'
import { decodeStatusRun, type Check } from './schema'

export const INTERRUPT_TEST = 'stops later stages when a stage is interrupted'

type Report = {
  readonly testResults: ReadonlyArray<{
    readonly name: string
    readonly assertionResults: ReadonlyArray<{ readonly title: string; readonly status: string }>
  }>
}

export const checksFromReport = (report: Report, measuredAt: string): ReadonlyArray<Check> => {
  const unitFiles = report.testResults.filter((file) => !file.name.replaceAll('\\', '/').includes('/test/e2e/'))
  const tests = unitFiles.flatMap((file) => file.assertionResults)
  const countsAvailable = unitFiles.length > 0 && unitFiles.every((file) => file.assertionResults.length > 0)
  const matches = unitFiles.filter((file) => file.name.replaceAll('\\', '/').endsWith('/test/composition.test.ts'))
    .flatMap((file) => file.assertionResults).filter((test) => test.title === INTERRUPT_TEST)
  const base = { owner: 'mc-compose', evidence: [], testRef: { file: 'test/composition.test.ts' }, measuredAt } as const
  return [
    { ...base, id: 'ledger/perf/fr-1.1', title: 'Interrupted stage stops the frame', group: 'ledger', verdict: matches.length === 1 && matches[0]?.status === 'passed' ? 'pass' : 'fail' },
    { ...base, id: 'ci/count/tests/mc-compose', title: 'Unit tests passed', group: 'ci', verdict: countsAvailable ? 'pass' : 'missing', value: tests.filter((test) => test.status === 'passed').length, unit: 'tests' },
    { ...base, id: 'ci/count/files/mc-compose', title: 'Unit test files', group: 'ci', verdict: countsAvailable ? 'pass' : 'missing', value: unitFiles.length, unit: 'files' },
  ]
}

export const suiteCount = (inputs: Partial<Record<Repository, unknown>>, measuredAt: string): Check => {
  let tests = 0
  let files = 0
  let e2e = 0
  const missing: string[] = []
  for (const repo of REPOSITORIES) {
    const decoded = decodeStatusRun(inputs[repo])
    if (Result.isFailure(decoded) || decoded.success.repo !== `${ORGANIZATION}/${repo}` || decoded.success.workflow !== 'ci') {
      missing.push(repo)
      continue
    }
    const run = decoded.success
    const expected = [
      [`ci/count/tests/${repo}`, 'tests'],
      [`ci/count/files/${repo}`, 'files'],
      ...(repo === 'mc-host-web' ? [['ci/count/e2e/mc-host-web', 'tests']] : []),
    ]
    const values = expected.map(([id, unit]) => {
      const matches = run.checks.filter((check) => check.id === id)
      const item = matches[0]
      return matches.length === 1 && item?.group === 'ci' && item.verdict === 'pass' && item.unit === unit && typeof item.value === 'number' && Number.isSafeInteger(item.value) && item.value >= 0 ? item.value : undefined
    })
    const [unitTests, unitFiles, hostE2e] = values
    if (unitTests === undefined || unitFiles === undefined || (repo === 'mc-host-web' && hostE2e === undefined)) {
      missing.push(repo)
      continue
    }
    tests += unitTests
    files += unitFiles
    if (hostE2e !== undefined) e2e = hostE2e
  }
  if (![tests, files, e2e, tests + e2e].every(Number.isSafeInteger)) missing.push('count overflow')
  const base = { id: 'ledger/performance/test-suite-count', title: 'Test suite count', group: 'ledger', owner: 'mc-compose', evidence: [], testRef: { file: 'scripts/status/suite-count.ts' }, measuredAt } as const
  return missing.length > 0
    ? { ...base, verdict: 'missing', reason: `Missing counts: ${missing.join(', ')}` }
    : { ...base, verdict: 'pass', value: tests + e2e, unit: 'tests', reason: `Unit tests: ${tests}; unit files: ${files}; host E2E: ${e2e}` }
}
