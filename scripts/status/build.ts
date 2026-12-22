/**
 * build.ts — the `status:build` CLI. It wires `aggregate.ts` to the real
 * network (Node's global `fetch`, anonymous or with `STATUS_READ_TOKEN`) and
 * prints the status report as JSON on stdout.
 *
 * Fetches:
 *   - every `SOURCES` file and the latest main CI run per repository, plus the
 *     shared conformance job of that run;
 *   - the main commit of every repository, which the staleness comparison needs
 *     (a `ci/*` check against the head of its CI run, any other result against
 *     the commit it was measured on);
 *   - Environment `release` of mc-host-web and its approvals (DoD-9);
 *   - `version.json` of the public site, which `live/*` results have to match.
 *
 * A repository's entry in `mainCommits` is missing when its main commit cannot
 * be read, which makes its results `stale` rather than a wrong `pass`. The
 * tests never touch this file; they call `aggregate.ts` with injected ports.
 */
import { Result } from 'effect'
import { fetchAcceptanceFrom } from './acceptance'
import { aggregate, type AggregatePorts, type CiOutcome, type FetchedRun, type Report } from './aggregate'
import { CI_WORKFLOW_FILES, conformanceResultFromJobs, mainResultFromRun, type GithubJob, type GithubRun } from './github'
import { fetchPublishedVersionFrom } from './published-version'
import { ORGANIZATION, REPOSITORIES, isRunFromSource, type Repository, type StatusSource } from './registry'
import { decodeStatusRun } from './schema'

const GITHUB_API = 'https://api.github.com'

const githubHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'User-Agent': 'mc-compose-status-site' }
  const token = process.env['STATUS_READ_TOKEN']
  if (token !== undefined && token !== '') {
    headers['Authorization'] = `Bearer ${token}`
    headers['Accept'] = 'application/vnd.github+json'
  }
  return headers
}

const githubFetch = async (path: string): Promise<unknown> => {
  const response = await fetch(`${GITHUB_API}${path}`, { headers: githubHeaders() })
  if (!response.ok) throw new Error(`GitHub API ${path}: HTTP ${response.status}`)
  return response.json()
}

/** `undefined` is HTTP 404: the resource does not exist, which is an answer, unlike a failed read. */
const githubFetchOptional = async (path: string): Promise<unknown> => {
  const response = await fetch(`${GITHUB_API}${path}`, { headers: githubHeaders() })
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`GitHub API ${path}: HTTP ${response.status}`)
  return response.json()
}

const fetchStatusRun: AggregatePorts['fetchStatusRun'] = async (source: StatusSource): Promise<FetchedRun> => {
  try {
    const response = await fetch(source.location.url)
    if (!response.ok) return { kind: 'failed', source, reason: `HTTP ${response.status}` }
    const decoded = decodeStatusRun(await response.json())
    if (Result.isFailure(decoded)) return { kind: 'unreadable', source, reason: decoded.failure.message }
    if (!isRunFromSource(decoded.success, source)) {
      return { kind: 'unreadable', source, reason: `run names ${decoded.success.repo}#${decoded.success.workflow}, not this source` }
    }
    return { kind: 'ok', run: decoded.success }
  } catch (error) {
    return { kind: 'failed', source, reason: error instanceof Error ? error.message : String(error) }
  }
}

const fetchCi: AggregatePorts['fetchCi'] = async (repository: Repository): Promise<CiOutcome> => {
  try {
    // The per-workflow endpoint reliably filters to the CI workflow; the
    // repository-wide `/actions/runs` `workflow` query does not (it returns
    // release / dependabot / browser-regression runs too).
    const workflow = CI_WORKFLOW_FILES[repository]
    const runs = (await githubFetch(
      `/repos/${ORGANIZATION}/${repository}/actions/workflows/${workflow}/runs?branch=main&status=completed&per_page=1`,
    )) as { workflow_runs?: ReadonlyArray<GithubRun> }
    const latest = runs.workflow_runs?.[0]
    if (latest === undefined) {
      return {
        kind: 'ok',
        repository,
        main: { verdict: 'not-run', reason: 'no completed CI run' },
        conformance: { verdict: 'not-run', reason: 'no completed CI run' },
      }
    }
    const jobs = (await githubFetch(`/repos/${ORGANIZATION}/${repository}/actions/runs/${latest.id}/jobs`)) as {
      jobs?: ReadonlyArray<GithubJob>
    }
    return {
      kind: 'ok',
      repository,
      run: { id: latest.id, htmlUrl: latest.html_url, headSha: latest.head_sha, completedAt: latest.updated_at },
      main: mainResultFromRun(latest.conclusion, latest.html_url),
      conformance: conformanceResultFromJobs(jobs.jobs ?? [], latest.html_url),
    }
  } catch (error) {
    return { kind: 'failed', repository, reason: error instanceof Error ? error.message : String(error) }
  }
}

const fetchMainCommit = async (repository: string): Promise<string | undefined> => {
  try {
    const data = (await githubFetch(`/repos/${repository}/commits/main`)) as { sha?: string }
    return data.sha
  } catch {
    // Without it the synthesized `ci/*` checks are stale, which is the honest result.
    return undefined
  }
}

const main = async (): Promise<void> => {
  const ports: AggregatePorts = {
    fetchStatusRun,
    fetchCi,
    fetchAcceptance: () => fetchAcceptanceFrom(githubFetchOptional),
    now: () => Date.now(),
  }

  // Every repository's main: a result or a CI run is current only against its own repository's main (D-10).
  const mainCommits: Record<string, string> = {}
  await Promise.all(
    REPOSITORIES.map(async (repository) => {
      const repo = `${ORGANIZATION}/${repository}`
      const commit = await fetchMainCommit(repo)
      if (commit !== undefined) mainCommits[repo] = commit
    }),
  )

  const published = await fetchPublishedVersionFrom((url) => fetch(url))
  if (published.version === undefined) process.stderr.write(`::warning::published version unavailable: ${published.reason}\n`)

  const result = await aggregate(ports, { mainCommits, publishedVersion: published.version })
  const report: Report = {
    generatedAt: new Date(result.currency.now).toISOString(),
    currency: result.currency,
    acceptance: result.acceptance,
    dods: result.dods,
    runs: result.runs,
    unreadable: result.unreadable,
    failed: result.failed,
  }
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
}

await main()
