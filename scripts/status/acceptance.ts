/**
 * acceptance.ts — reads DoD-9 from the GitHub API (55 §4.3, D-10).
 *
 * The orchestrator records its decision by approving or rejecting the pending
 * deployment of Environment `release` of mc-host-web (orchestration plan §9.5).
 * The record lives in three places, so three reads are joined:
 *
 *   - the deployments of the environment give the commit each was made for;
 *   - the `package.json` at that commit gives the version the decision is about,
 *     because the environment only allows `main`, so a deployment's ref is never
 *     a version tag;
 *   - the approvals of the Actions run that owns the deployment give who decided
 *     and in which state. A deployment status cannot say who, since GitHub
 *     writes it as `github-actions[bot]`.
 *
 * `decidedAt` is the time of the deployment's newest status. It is a record for
 * the reader, not an order: an approval has no time of its own and GitHub keeps
 * appending statuses to a deployment, so `dod-rules.ts` does not sort by it.
 *
 * The module never touches the network: `build.ts` passes the real `get`. A
 * failed request (`build.ts` words it `GitHub API <path>: HTTP <status>`) or a
 * response without the documented shape throws, and `aggregate.ts` turns the
 * throw into an `unreadable` acceptance that keeps the message.
 */
import type { AcceptanceDecision, ReleaseAcceptance } from './dod-rules'

export const ACCEPTANCE_REPOSITORY = 'nerima-games/mc-host-web'
export const ACCEPTANCE_ENVIRONMENT = 'release'

/** How many of the newest deployments are read; the candidate version needs only the latest decision. */
const DEPLOYMENTS_READ = 30

/** Reads one GitHub API path. `undefined` means HTTP 404; any other failure throws. */
export type GithubGet = (path: string) => Promise<unknown>

type Json = Readonly<Record<string, unknown>>

const isJson = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

const malformed = (what: string): Error => new Error(`GitHub API returned ${what} in an unexpected shape`)

const arrayOf = (value: unknown, what: string): ReadonlyArray<unknown> => {
  if (!Array.isArray(value)) throw malformed(what)
  return value
}

const fieldOf = (value: unknown, key: string, what: string): unknown => {
  if (!isJson(value)) throw malformed(what)
  return value[key]
}

const textOf = (value: unknown, key: string, what: string): string => {
  const field = fieldOf(value, key, what)
  if (typeof field !== 'string' || field === '') throw malformed(`${what}.${key}`)
  return field
}

/** The `version` of the `package.json` at `ref`, or `undefined` when the file does not exist there. */
const versionAt = async (get: GithubGet, ref: string): Promise<string | undefined> => {
  const file = await get(`/repos/${ACCEPTANCE_REPOSITORY}/contents/package.json?ref=${encodeURIComponent(ref)}`)
  if (file === undefined) return undefined
  const content = Buffer.from(textOf(file, 'content', 'package.json'), 'base64').toString('utf8')
  return textOf(JSON.parse(content), 'version', 'package.json')
}

const RUN_OF_LOG_URL = /\/actions\/runs\/(\d+)(?:\/|$)/

type Deployment = { readonly id: number; readonly sha: string }

const parseDeployment = (value: unknown): Deployment => {
  const id = fieldOf(value, 'id', 'deployment')
  if (typeof id !== 'number') throw malformed('deployment.id')
  return { id, sha: textOf(value, 'sha', 'deployment') }
}

/**
 * The decisions recorded on one deployment: none while it waits for review or
 * when the run that owns it cannot be found.
 */
const decisionsOf = async (get: GithubGet, deployment: Deployment): Promise<ReadonlyArray<AcceptanceDecision>> => {
  const statuses = arrayOf(await get(`/repos/${ACCEPTANCE_REPOSITORY}/deployments/${deployment.id}/statuses`), 'statuses')
  const newest = statuses[0]
  if (newest === undefined) return []
  const logUrl = fieldOf(newest, 'log_url', 'deployment status')
  // GitHub makes `log_url` optional; without it the run that holds the approvals cannot be found.
  if (typeof logUrl !== 'string' || logUrl === '') throw new Error(`deployment ${deployment.id} has no log_url on its newest status`)
  const runId = RUN_OF_LOG_URL.exec(logUrl)?.[1]
  if (runId === undefined) return []
  const version = await versionAt(get, deployment.sha)
  if (version === undefined) return []

  const approvals = arrayOf(await get(`/repos/${ACCEPTANCE_REPOSITORY}/actions/runs/${runId}/approvals`), 'approvals')
  const decidedAt = textOf(newest, 'created_at', 'deployment status')
  return approvals.flatMap((approval): ReadonlyArray<AcceptanceDecision> => {
    const state = fieldOf(approval, 'state', 'approval')
    const environments = arrayOf(fieldOf(approval, 'environments', 'approval'), 'approval.environments')
    const forRelease = environments.some((environment) => fieldOf(environment, 'name', 'environment') === ACCEPTANCE_ENVIRONMENT)
    if (!forRelease || (state !== 'approved' && state !== 'rejected')) return []
    return [{ version, decidedBy: textOf(fieldOf(approval, 'user', 'approval'), 'login', 'approval.user'), decidedAt, state }]
  })
}

export const fetchAcceptanceFrom = async (get: GithubGet): Promise<ReleaseAcceptance> => {
  const environment = await get(`/repos/${ACCEPTANCE_REPOSITORY}/environments/${ACCEPTANCE_ENVIRONMENT}`)
  if (environment === undefined) return { environment: 'absent' }

  const deployments = arrayOf(
    await get(`/repos/${ACCEPTANCE_REPOSITORY}/deployments?environment=${ACCEPTANCE_ENVIRONMENT}&per_page=${DEPLOYMENTS_READ}`),
    'deployments',
  ).map(parseDeployment)
  const [candidateVersion, decisions] = await Promise.all([
    versionAt(get, 'main'),
    Promise.all(deployments.map((deployment) => decisionsOf(get, deployment))),
  ])
  return { environment: 'present', candidateVersion, decisions: decisions.flat() }
}
