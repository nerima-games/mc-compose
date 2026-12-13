import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { ORGANIZATION, REPOSITORIES, RELEASE_STATUS_TAG, SOURCES, type Repository } from './registry'
import { checksFromReport, suiteCount } from './suite-count'

const curl = promisify(execFile)
const measuredAt = new Date().toISOString()
const report = JSON.parse(await readFile('test-results/status-vitest.json', 'utf8'))
const localChecks = checksFromReport(report, measuredAt)
const inputs: Partial<Record<Repository, unknown>> = {}
await Promise.all(REPOSITORIES.filter((repo) => repo !== 'mc-compose').map(async (repo) => {
  const source = SOURCES.find((item) => item.repo === `${ORGANIZATION}/${repo}` && item.workflow === 'ci')
  const url = source?.location.url ?? `https://github.com/${ORGANIZATION}/${repo}/releases/download/${RELEASE_STATUS_TAG}/ci.json`
  try {
    const { stdout } = await curl('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '20', url], { maxBuffer: 2_000_000 })
    inputs[repo] = JSON.parse(stdout)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Could not read ${repo}: ${message.replaceAll(/\s+/g, ' ')}`)
    inputs[repo] = undefined
  }
}))
const runId = Number(process.env['GITHUB_RUN_ID'])
const commit = process.env['GITHUB_SHA']
const version = JSON.parse(await readFile('package.json', 'utf8')).version
inputs['mc-compose'] = {
  schema: 'status/v1', repo: `${ORGANIZATION}/mc-compose`, workflow: 'ci', runId,
  runUrl: `https://github.com/${ORGANIZATION}/mc-compose/actions/runs/${runId}`,
  commit, version, startedAt: measuredAt, finishedAt: measuredAt,
  environment: { tier: 'CI', browser: 'none' }, stateChangingQaCommands: 0, checks: localChecks,
}
await writeFile('status-checks.json', JSON.stringify([...localChecks, suiteCount(inputs, measuredAt)]))
