/**
 * Tests for `scripts/status/github.ts`: the pure GitHub Actions mapping that
 * `build.ts` wires. No network: run conclusions and job lists go in, verdicts
 * come out.
 */
import { describe, expect, it } from '@effect/vitest'
import {
  CI_WORKFLOW_FILES,
  SHARED_CONFORMANCE_JOB_NAMES,
  conformanceResultFromJobs,
  mainResultFromRun,
  type GithubJob,
} from '../../scripts/status/github'
import { REPOSITORIES } from '../../scripts/status/registry'

const RUN_URL = 'https://github.com/nerima-games/mc-render/actions/runs/46180563000'

const job = (name: string, conclusion: string | null): GithubJob => ({ name, conclusion })

describe('CI_WORKFLOW_FILES', () => {
  it('names ci.yaml for exactly the 17 repositories, never a release or dependabot workflow', () => {
    expect(Object.keys(CI_WORKFLOW_FILES).sort()).toEqual([...REPOSITORIES].sort())
    for (const repository of REPOSITORIES) {
      expect(CI_WORKFLOW_FILES[repository]).toBe('ci.yaml')
    }
  })
})

describe('mainResultFromRun', () => {
  it('maps success to pass', () => {
    expect(mainResultFromRun('success', RUN_URL)).toEqual({ verdict: 'pass' })
  })

  it('maps failure, timed_out and cancelled to fail with the conclusion and run URL', () => {
    expect(mainResultFromRun('failure', RUN_URL)).toEqual({
      verdict: 'fail',
      reason: `main CI concluded failure (${RUN_URL})`,
    })
    expect(mainResultFromRun('timed_out', RUN_URL).verdict).toBe('fail')
    expect(mainResultFromRun('cancelled', RUN_URL).verdict).toBe('fail')
  })

  it('maps a null conclusion (still running) to not-run, never fail', () => {
    expect(mainResultFromRun(null, RUN_URL)).toEqual({
      verdict: 'not-run',
      reason: `main CI run has not concluded (${RUN_URL})`,
    })
  })
})

describe('SHARED_CONFORMANCE_JOB_NAMES', () => {
  it('is exactly the two job display names of the shared conformance action', () => {
    expect(SHARED_CONFORMANCE_JOB_NAMES).toEqual(['Shared ast-grep conformance', 'conformance'])
  })
})

describe('conformanceResultFromJobs', () => {
  it('maps a successful conformance job to pass', () => {
    expect(conformanceResultFromJobs([job('Shared ast-grep conformance', 'success')], RUN_URL)).toEqual({ verdict: 'pass' })
  })

  it('maps a failed conformance job to fail', () => {
    expect(conformanceResultFromJobs([job('conformance', 'failure')], RUN_URL)).toEqual({
      verdict: 'fail',
      reason: `conformance concluded failure (${RUN_URL})`,
    })
  })

  it('maps a run with no conformance job to not-run', () => {
    expect(conformanceResultFromJobs([job('ci', 'success')], RUN_URL)).toEqual({
      verdict: 'not-run',
      reason: `no conformance job in the latest CI run (${RUN_URL})`,
    })
  })

  it('maps a run whose only conformance job is the non-shared roster job to not-run', () => {
    expect(conformanceResultFromJobs([job('Roster manifest conformance', 'success')], RUN_URL)).toEqual({
      verdict: 'not-run',
      reason: `no conformance job in the latest CI run (${RUN_URL})`,
    })
  })

  it('ignores a non-shared conformance job when the shared one is present', () => {
    expect(
      conformanceResultFromJobs(
        [job('Roster manifest conformance', 'failure'), job('Shared ast-grep conformance', 'success')],
        RUN_URL,
      ),
    ).toEqual({ verdict: 'pass' })
  })
})
