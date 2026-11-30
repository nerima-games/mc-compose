/**
 * aggregate.ts — merges the fetched `status/v1` results and the GitHub API CI
 * results into one `StatusRun` list, then computes the thirteen DoD cards
 * (docs/ux/55 §4).
 *
 * The module never touches the network or the clock itself: every fetch and
 * `now` arrive as an injected port, so the tests run without a network and
 * `build.ts` is the only place that wires the real fetches. A fetch that fails
 * or a file that does not decode is reported in `failed` / `unreadable` rather
 * than dropped or shown as a pass: a check that was not fetched simply stays
 * absent, and `dod-rules` turns that into `missing`.
 */
import { evaluateDods, type Currency, type DodResult, type ReleaseAcceptance } from './dod-rules'
import { ORGANIZATION, REPOSITORIES, SOURCES, type Repository, type StatusSource } from './registry'
import type { Check, Evidence, StatusRun } from './schema'

const MC_COMPOSE_REPO = `${ORGANIZATION}/mc-compose`

/** A `status/v1` result, or why it could not be read. */
export type FetchedRun =
  | { readonly kind: 'ok'; readonly run: StatusRun }
  | { readonly kind: 'unreadable'; readonly source: StatusSource; readonly reason: string }
  | { readonly kind: 'failed'; readonly source: StatusSource; readonly reason: string }

/** The latest main CI run and the shared conformance action, per repository. */
export type MainCiResult = { readonly verdict: 'pass' | 'fail' | 'not-run'; readonly reason?: string }
export type ConformanceCiResult = { readonly verdict: 'pass' | 'fail' | 'not-run'; readonly reason?: string }

/** The real GitHub Actions run the `ci/*` verdicts were read from. */
export type CiRunInfo = {
  readonly id: number
  readonly htmlUrl: string
  readonly headSha: string
  /** ISO 8601 completion time, from the run's `updated_at`. */
  readonly completedAt: string
}

export type CiOutcome =
  | {
      readonly kind: 'ok'
      readonly repository: Repository
      readonly main: MainCiResult
      readonly conformance: ConformanceCiResult
      /** Absent when no completed CI run exists; then the checks are `not-run` and have no run URL. */
      readonly run?: CiRunInfo
    }
  | { readonly kind: 'failed'; readonly repository: Repository; readonly reason: string }

export type AggregatePorts = {
  readonly fetchStatusRun: (source: StatusSource) => Promise<FetchedRun>
  readonly fetchCi: (repository: Repository) => Promise<CiOutcome>
  readonly fetchAcceptance: () => Promise<ReleaseAcceptance>
  readonly now: () => number
}

/** The parts of the currency the CLI (or a test) already knows before aggregating. */
export type AggregateInput = {
  readonly mainCommits: Readonly<Record<string, string>>
  readonly publishedVersion: string | undefined
}

export type FetchFailure = { readonly repo: string; readonly workflow: string; readonly reason: string }

export type AggregateResult = {
  readonly currency: Currency
  readonly acceptance: ReleaseAcceptance | undefined
  readonly dods: ReadonlyArray<DodResult>
  readonly runs: ReadonlyArray<StatusRun>
  readonly unreadable: ReadonlyArray<FetchFailure>
  readonly failed: ReadonlyArray<FetchFailure>
}

export type Report = AggregateResult & { readonly generatedAt: string }

const synthesizedCheck = (
  id: string,
  verdict: Check['verdict'],
  reason: string | undefined,
  measuredAt: string,
  evidence: ReadonlyArray<Evidence>,
): Check => ({
  id,
  title: `ci check ${id}`,
  group: 'ci',
  owner: ORGANIZATION,
  verdict,
  ...(reason === undefined ? {} : { reason }),
  evidence,
  testRef: { file: '.github/workflows/status-site.yml' },
  measuredAt,
})

/** The real run's page as the check's evidence; the caption carries its URL and head SHA. */
const runEvidence = (run: CiRunInfo): ReadonlyArray<Evidence> => [
  { kind: 'log', path: 'ci-run', caption: `${run.htmlUrl} (head ${run.headSha})` },
]

/** The real run's completion time when there is one; the synthetic clock otherwise. */
const measuredAtOf = (outcome: Extract<CiOutcome, { readonly kind: 'ok' }>, currency: Currency): string =>
  outcome.run?.completedAt ?? new Date(currency.now).toISOString()

const mainCheck = (outcome: Extract<CiOutcome, { readonly kind: 'ok' }>, currency: Currency): Check => {
  const measuredAt = measuredAtOf(outcome, currency)
  const evidence = outcome.run === undefined ? [] : runEvidence(outcome.run)
  const id = `ci/${outcome.repository}/main`
  if (outcome.main.verdict === 'pass') return synthesizedCheck(id, 'pass', undefined, measuredAt, evidence)
  const verdict = outcome.main.verdict === 'fail' ? 'fail' : 'missing'
  return synthesizedCheck(id, verdict, outcome.main.reason ?? 'latest main CI run failed', measuredAt, evidence)
}

const conformanceCheck = (outcome: Extract<CiOutcome, { readonly kind: 'ok' }>, currency: Currency): Check => {
  const measuredAt = measuredAtOf(outcome, currency)
  const evidence = outcome.run === undefined ? [] : runEvidence(outcome.run)
  const id = `ci/${outcome.repository}/conformance`
  if (outcome.conformance.verdict === 'not-run') {
    return synthesizedCheck(id, 'missing', outcome.conformance.reason ?? 'conformance action has not run', measuredAt, evidence)
  }
  if (outcome.conformance.verdict === 'fail') {
    return synthesizedCheck(id, 'fail', outcome.conformance.reason ?? 'conformance action failed', measuredAt, evidence)
  }
  return synthesizedCheck(id, 'pass', undefined, measuredAt, evidence)
}

/**
 * One synthetic `StatusRun` per repository, holding its two `ci/*` checks. The
 * run speaks as mc-compose's `status-site` workflow because the aggregator is
 * the publisher that produced these checks. Its commit is mc-compose's current
 * main so a stale or unknown main shows up through `staleReason`; the run ID
 * and timestamps are synthetic because one `StatusRun` has no GitHub run of its
 * own. The real run's page and completion time are carried by the checks
 * instead (their `evidence` and `measuredAt`).
 */
const synthesizeCiRun = (outcome: Extract<CiOutcome, { readonly kind: 'ok' }>, currency: Currency): StatusRun => {
  const commit = currency.mainCommits[MC_COMPOSE_REPO] ?? '0'.repeat(40)
  const finishedAt = new Date(currency.now).toISOString()
  return {
    schema: 'status/v1',
    repo: MC_COMPOSE_REPO,
    workflow: 'status-site',
    // Synthetic: one StatusRun holds both `ci/*` checks but has no single GitHub run of its own.
    runId: 0,
    // A real page (the repository's actions list), never a fabricated `/runs/0` run page.
    runUrl: `https://github.com/${MC_COMPOSE_REPO}/actions`,
    commit,
    version: currency.publishedVersion ?? '0.0.0',
    startedAt: new Date(currency.now - 1).toISOString(),
    finishedAt,
    environment: { tier: 'CI', browser: 'chromium' },
    stateChangingQaCommands: 0,
    checks: [mainCheck(outcome, currency), conformanceCheck(outcome, currency)],
  }
}

const readAcceptance = async (ports: AggregatePorts): Promise<ReleaseAcceptance | undefined> => {
  try {
    return await ports.fetchAcceptance()
  } catch {
    // A failed deployments read is "not approved", never "approved": DoD-9 reads `undefined` as missing.
    return undefined
  }
}

export const aggregate = async (ports: AggregatePorts, input: AggregateInput): Promise<AggregateResult> => {
  const currency: Currency = { now: ports.now(), mainCommits: input.mainCommits, publishedVersion: input.publishedVersion }

  const [fetched, ciOutcomes, acceptance] = await Promise.all([
    Promise.all(SOURCES.map((source) => ports.fetchStatusRun(source))),
    Promise.all(REPOSITORIES.map((repository) => ports.fetchCi(repository))),
    readAcceptance(ports),
  ])

  const runs: StatusRun[] = []
  const unreadable: FetchFailure[] = []
  const failed: FetchFailure[] = []

  for (const result of fetched) {
    if (result.kind === 'ok') {
      runs.push(result.run)
    } else if (result.kind === 'unreadable') {
      unreadable.push({ repo: result.source.repo, workflow: result.source.workflow, reason: result.reason })
    } else {
      failed.push({ repo: result.source.repo, workflow: result.source.workflow, reason: result.reason })
    }
  }

  for (const outcome of ciOutcomes) {
    if (outcome.kind === 'ok') {
      runs.push(synthesizeCiRun(outcome, currency))
    } else {
      failed.push({ repo: `${ORGANIZATION}/${outcome.repository}`, workflow: 'ci', reason: outcome.reason })
    }
  }

  return {
    currency,
    acceptance,
    dods: evaluateDods({ runs, currency, acceptance }),
    runs,
    unreadable,
    failed,
  }
}
