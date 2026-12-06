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
 * The identity of a synthesized run. On GitHub Actions the real run ID and
 * repository come from the environment, so the resulting `runUrl` is the real
 * page of the run that published the file. Outside Actions there is no run, so
 * the synthetic `/actions/runs/0` page keeps `runUrl` within the `status/v1`
 * schema without naming a run that never existed.
 */
const synthesizedRunIdentity = (): { readonly runId: number; readonly runUrl: string } => {
  const runIdFromEnv = process.env['GITHUB_RUN_ID']
  const repository = process.env['GITHUB_REPOSITORY']
  if (runIdFromEnv !== undefined && repository !== undefined) {
    const runId = Number(runIdFromEnv)
    if (Number.isInteger(runId) && runId >= 0) {
      const serverUrl = process.env['GITHUB_SERVER_URL'] ?? 'https://github.com'
      return { runId, runUrl: `${serverUrl}/${repository}/actions/runs/${runId}` }
    }
  }
  // Synthetic identity for runs outside Actions; runId 0 satisfies the /actions/runs/{runId} schema.
  return { runId: 0, runUrl: `https://github.com/${MC_COMPOSE_REPO}/actions/runs/0` }
}

/**
 * One synthetic `StatusRun` per repository, holding its two `ci/*` checks. The
 * run speaks as mc-compose's `status-site` workflow because the aggregator is
 * the publisher that produced these checks. Its commit is mc-compose's current
 * main so a stale or unknown main shows up through `staleReason`. The run's
 * identity comes from `synthesizedRunIdentity`; the real CI run's page and
 * completion time are carried by the checks instead (their `evidence` and
 * `measuredAt`).
 */
const synthesizeCiRun = (outcome: Extract<CiOutcome, { readonly kind: 'ok' }>, currency: Currency): StatusRun => {
  const commit = currency.mainCommits[MC_COMPOSE_REPO] ?? '0'.repeat(40)
  const finishedAt = new Date(currency.now).toISOString()
  const identity = synthesizedRunIdentity()
  return {
    schema: 'status/v1',
    repo: MC_COMPOSE_REPO,
    workflow: 'status-site',
    runId: identity.runId,
    runUrl: identity.runUrl,
    commit,
    version: currency.publishedVersion ?? '0.0.0',
    startedAt: new Date(currency.now - 1).toISOString(),
    finishedAt,
    environment: { tier: 'CI', browser: 'chromium' },
    stateChangingQaCommands: 0,
    checks: [mainCheck(outcome, currency), conformanceCheck(outcome, currency)],
  }
}

/** A `missing` `ci/*` check standing in for a CI fetch the aggregator could not read. */
const failedCiCheck = (repository: Repository, kind: 'main' | 'conformance', reason: string, measuredAt: string): Check => {
  const id = `ci/${repository}/${kind}`
  const subject = kind === 'main' ? 'latest main CI run' : 'conformance action'
  return synthesizedCheck(id, 'missing', `${subject} could not be read: ${reason}`, measuredAt, [])
}

/**
 * A failed CI fetch still has to speak for its two `ci/*` checks as `missing`
 * at `now`; otherwise a stale pass from another publisher would let DoD-6 stay
 * green. The run carries the same identity as the `ok` case.
 */
const synthesizeFailedCiRun = (outcome: Extract<CiOutcome, { readonly kind: 'failed' }>, currency: Currency): StatusRun => {
  const commit = currency.mainCommits[MC_COMPOSE_REPO] ?? '0'.repeat(40)
  const measuredAt = new Date(currency.now).toISOString()
  const identity = synthesizedRunIdentity()
  return {
    schema: 'status/v1',
    repo: MC_COMPOSE_REPO,
    workflow: 'status-site',
    runId: identity.runId,
    runUrl: identity.runUrl,
    commit,
    version: currency.publishedVersion ?? '0.0.0',
    startedAt: new Date(currency.now - 1).toISOString(),
    finishedAt: measuredAt,
    environment: { tier: 'CI', browser: 'chromium' },
    stateChangingQaCommands: 0,
    checks: [
      failedCiCheck(outcome.repository, 'main', outcome.reason, measuredAt),
      failedCiCheck(outcome.repository, 'conformance', outcome.reason, measuredAt),
    ],
  }
}

const readAcceptance = async (ports: AggregatePorts): Promise<ReleaseAcceptance> => {
  try {
    return await ports.fetchAcceptance()
  } catch (error) {
    // A failed read is "not approved", never "approved": DoD-9 reads it as missing, with the reason kept apart from "no environment".
    return { environment: 'unreadable', reason: error instanceof Error ? error.message : String(error) }
  }
}

export const aggregate = async (ports: AggregatePorts, input: AggregateInput): Promise<AggregateResult> => {
  const now = ports.now()

  const [fetched, ciOutcomes, acceptance] = await Promise.all([
    Promise.all(SOURCES.map((source) => ports.fetchStatusRun(source))),
    Promise.all(REPOSITORIES.map((repository) => ports.fetchCi(repository))),
    readAcceptance(ports),
  ])

  const currency: Currency = {
    now,
    mainCommits: input.mainCommits,
    publishedVersion: input.publishedVersion,
    ciHeads: Object.fromEntries(
      ciOutcomes.flatMap((outcome) =>
        outcome.kind === 'ok' && outcome.run !== undefined ? [[`${ORGANIZATION}/${outcome.repository}`, outcome.run.headSha]] : [],
      ),
    ),
  }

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
      runs.push(synthesizeFailedCiRun(outcome, currency))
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
