/**
 * github.ts — pure GitHub Actions data mapping for `build.ts`. No network, no
 * clock: raw run/job JSON goes in, `MainCiResult` / `ConformanceCiResult` come
 * out, so the tests exercise the verdict rules without `build.ts`'s top-level
 * `await main()` firing the real fetches.
 *
 * The CI workflow file name per repository is a fact of the repositories, not
 * of this build: it is the one workflow the status site reads for DoD-6, and
 * excluding it from the fetch keeps release / dependabot / browser-regression
 * runs out of the `ci/*` checks.
 */
import type { Repository } from './registry'
import type { ConformanceCiResult, MainCiResult } from './aggregate'

/**
 * The CI workflow file name per repository, as returned by
 * `GET /repos/{org}/{repo}/actions/workflows` (Phase 1). Every repository names
 * its CI workflow `ci.yaml`; mc-render also has a separate `browser-regression.yml`
 * workflow that must not feed the `ci/*` checks, so the per-workflow runs
 * endpoint (`/actions/workflows/{file}/runs`) is used instead of the
 * repository-wide `/actions/runs` filter, which ignores the `workflow` query.
 */
export const CI_WORKFLOW_FILES: Readonly<Record<Repository, string>> = {
  'mc-compose': 'ci.yaml',
  'mc-host-web': 'ci.yaml',
  'mx-ui': 'ci.yaml',
  'mx-gameplay': 'ci.yaml',
  'mx-redstone': 'ci.yaml',
  'mx-multiplayer': 'ci.yaml',
  'mc-server': 'ci.yaml',
  'mc-kernel': 'ci.yaml',
  'mc-sim': 'ci.yaml',
  'mc-save': 'ci.yaml',
  'mc-worldgen': 'ci.yaml',
  'mc-meshing': 'ci.yaml',
  'mc-render': 'ci.yaml',
  'mc-physics': 'ci.yaml',
  'mc-noise': 'ci.yaml',
  'mc-audio': 'ci.yaml',
  'mc-dev-meta': 'ci.yaml',
}

/**
 * The caller-side job display names of the shared
 * `nerima-games/.github/conformance/ast-grep` action. `Roster manifest
 * conformance` (mc-compose) runs `pnpm check:roster`, not the shared action, so
 * it is deliberately excluded.
 */
export const SHARED_CONFORMANCE_JOB_NAMES: readonly string[] = ['Shared ast-grep conformance', 'conformance']

/** One workflow run, the fields `build.ts` reads from the GitHub API. */
export type GithubRun = {
  readonly id: number
  readonly html_url: string
  readonly head_sha: string
  readonly conclusion: string | null
  readonly updated_at: string
}

/** One job of a workflow run. */
export type GithubJob = {
  readonly name: string
  readonly conclusion: string | null
}

/**
 * The run conclusion maps to the `ci/<repo>/main` verdict. A run without a
 * conclusion is still in progress, so it is `not-run`, never `fail`; every
 * other non-success conclusion (`failure`, `timed_out`, `cancelled`, …) fails.
 */
export const mainResultFromRun = (conclusion: string | null, htmlUrl: string): MainCiResult => {
  if (conclusion === 'success') return { verdict: 'pass' }
  if (conclusion === null) return { verdict: 'not-run', reason: `main CI run has not concluded (${htmlUrl})` }
  return { verdict: 'fail', reason: `main CI concluded ${conclusion} (${htmlUrl})` }
}

/**
 * The shared conformance job, by name. Only the job display names that invoke
 * the shared `nerima-games/.github/conformance/ast-grep` action are accepted,
 * matched exactly against `SHARED_CONFORMANCE_JOB_NAMES`; other `conformance`
 * jobs such as `Roster manifest conformance` are ignored.
 */
const conformanceJob = (jobs: ReadonlyArray<GithubJob>): GithubJob | undefined =>
  jobs.find((job) => SHARED_CONFORMANCE_JOB_NAMES.includes(job.name))

/** The conformance job's conclusion maps to the `ci/<repo>/conformance` verdict. */
export const conformanceResultFromJobs = (jobs: ReadonlyArray<GithubJob>, htmlUrl: string): ConformanceCiResult => {
  const job = conformanceJob(jobs)
  if (job === undefined) return { verdict: 'not-run', reason: `no conformance job in the latest CI run (${htmlUrl})` }
  if (job.conclusion === 'success') return { verdict: 'pass' }
  if (job.conclusion === null) return { verdict: 'not-run', reason: `conformance has not concluded (${htmlUrl})` }
  return { verdict: 'fail', reason: `conformance concluded ${job.conclusion} (${htmlUrl})` }
}
