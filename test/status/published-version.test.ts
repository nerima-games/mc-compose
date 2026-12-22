/**
 * Tests for `scripts/status/published-version.ts`: a mocked `version.json`
 * response goes in, and only a well-formed one may let `live/smoke` count.
 */
import { describe, expect, it } from '@effect/vitest'
import { staleReason, type CheckEntry } from '../../scripts/status/dod-rules'
import { PUBLISHED_VERSION_URL, fetchPublishedVersionFrom } from '../../scripts/status/published-version'
import { classifyCheck } from '../../scripts/status/registry'
import { VERSION, check, currency, run } from './fixtures'

const smokeEntry = (): CheckEntry => {
  const measured = check('live/smoke')
  const classification = classifyCheck(measured)
  if (classification.kind !== 'registered') throw new Error('live/smoke is not registered')
  return {
    run: run([measured], { repo: 'nerima-games/mc-host-web', version: VERSION }),
    check: measured,
    registration: classification.registration,
  }
}

const answering = (body: string, status = 200) => async () => new Response(body, { status })

describe('the published version', () => {
  it('reads version.json of the public site and lets a result of that version count', async () => {
    const requested: string[] = []
    const published = await fetchPublishedVersionFrom(async (url) => {
      requested.push(url)
      return new Response(JSON.stringify({ version: VERSION, commit: 'a'.repeat(40) }))
    })

    expect(requested).toEqual([PUBLISHED_VERSION_URL])
    expect(published).toEqual({ version: VERSION })
    expect(staleReason(smokeEntry(), currency({ publishedVersion: published.version }))).toBeUndefined()
  })

  it.each([
    ['nothing is deployed', answering('Not Found', 404)],
    ['the server fails', answering(JSON.stringify({ version: VERSION }), 500)],
    ['the request fails', async () => Promise.reject(new Error('network down'))],
    ['the body is not JSON', answering('<!doctype html>')],
    ['the body is null', answering('null')],
    ['the body is a string', answering(JSON.stringify(VERSION))],
    ['the version is missing', answering('{}')],
    ['the version is not a string', answering('{"version":1}')],
    ['the version is empty', answering('{"version":""}')],
    ['the version has another shape', answering(`{"version":"v${VERSION}"}`)],
  ])('keeps a live result stale when %s', async (_case, get) => {
    const published = await fetchPublishedVersionFrom(get)

    expect(published).toMatchObject({ version: undefined, reason: expect.stringContaining(PUBLISHED_VERSION_URL) })
    expect(staleReason(smokeEntry(), currency({ publishedVersion: published.version }))).toBe('version')
  })
})
