/**
 * Tests for `scripts/status/registry.ts`: the ID list the site relies on
 * must be stable, complete, and consistent with the documents it mirrors.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from '@effect/vitest'
import {
  AUDIT_CHECK_IDS,
  CATALOG_CHECK_IDS,
  DOD_IDS,
  DOD_REQUIREMENTS,
  LEDGER_IDS,
  LEDGER_OUT_OF_SCOPE_IDS,
  LEDGER_PACKAGES,
  ORGANIZATION,
  REPOSITORIES,
  SCREEN_CHECK_IDS,
  SCREEN_LANGUAGES,
  SCREEN_STATES,
  SCREEN_WIDTHS,
  RELEASE_STATUS_TAG,
  SOURCES,
  classifyCheck,
  isPublishedBy,
  publishersOf,
  isRunFromSource,
  type DodId,
} from '../../scripts/status/registry'
import { evaluateDods } from '../../scripts/status/dod-rules'
import { CHECK_GROUPS } from '../../scripts/status/schema'
import { check, currency, run } from './fixtures'

const COMPLETION_CRITERIA = new URL('../../docs/execution/completion-criteria.md', import.meta.url)

describe('LEDGER_IDS', () => {
  it('lists the same IDs as the parity ledger table, in the same order', () => {
    const table = readFileSync(COMPLETION_CRITERIA, 'utf8')
    const documented = [...table.matchAll(/^\| `([a-z-]+\/[^`]+)` \| (?:implemented|partial|missing|runtime-only) \|/gm)].map(
      (match) => match[1],
    )

    expect(documented).toHaveLength(98)
    expect(LEDGER_IDS).toEqual(documented)
  })

  it('has no duplicates and names only IDs that exist', () => {
    expect(new Set(LEDGER_IDS).size).toBe(LEDGER_IDS.length)
    for (const id of LEDGER_OUT_OF_SCOPE_IDS) expect(LEDGER_IDS).toContain(id)
  })
})

describe('DoD-1 publishers and packages', () => {
  it('covers all 88 ordinary rows and assigns all six exceptions to their CI', () => {
    const exceptions: Record<string, string> = {
      'content/item-types': 'mc-kernel',
      'content/recipes': 'mc-kernel',
      'perf/fr-1.1': 'mc-compose',
      'perf/fr-2.2': 'mc-worldgen',
      'perf/fr-4.2': 'mc-worldgen',
      'performance/test-suite-count': 'mc-compose',
    }
    const ordinary = LEDGER_IDS.filter((id) => !LEDGER_OUT_OF_SCOPE_IDS.includes(id) && !(id in exceptions))
    expect(ordinary).toHaveLength(88)
    expect(Object.keys(LEDGER_PACKAGES).sort()).toEqual([...ordinary].sort())
    for (const id of ordinary) {
      expect(LEDGER_PACKAGES[id]?.length, id).toBeGreaterThan(0)
      expect(publishersOf(`ledger/${id}`)).toEqual([{ repo: `${ORGANIZATION}/mc-host-web`, workflow: 'ci' }])
    }
    for (const [id, repo] of Object.entries(exceptions)) {
      expect(publishersOf(`ledger/${id}`)).toEqual([{ repo: `${ORGANIZATION}/${repo}`, workflow: 'ci' }])
      expect(isPublishedBy(`ledger/${id}`, { repo: `${ORGANIZATION}/mc-host-web`, workflow: 'ci' })).toBe(false)
    }
  })
})

describe('REPOSITORIES', () => {
  it('lists the 17 repositories of the run once each', () => {
    expect(REPOSITORIES).toHaveLength(17)
    expect(new Set(REPOSITORIES).size).toBe(17)
  })
})

describe('DOD_REQUIREMENTS', () => {
  const withChecks = DOD_IDS.filter((dod) => dod !== 9)

  it('has an entry for each of the 13 DoD', () => {
    expect(Object.keys(DOD_REQUIREMENTS).map(Number)).toEqual([...DOD_IDS])
  })

  it('requires something for every DoD that is computed from checks, so an empty result cannot pass', () => {
    for (const dod of withChecks) {
      const requirement = DOD_REQUIREMENTS[dod]
      expect(requirement.requiredIds.length + requirement.coverage.length, `DoD-${dod}`).toBeGreaterThan(0)
    }
  })

  it('requires nothing by ID for DoD-9, which reads the deployments API', () => {
    expect(DOD_REQUIREMENTS[9]).toEqual({ requiredIds: [], coverage: [] })
  })

  it('registers every required ID for the DoD that requires it and for no other', () => {
    for (const dod of withChecks) {
      for (const id of DOD_REQUIREMENTS[dod].requiredIds) {
        const classification = classifyCheck(check(id))
        expect(classification.kind, id).toBe('registered')
        if (classification.kind === 'registered') {
          expect(classification.registration.dods, id).toEqual([dod])
        }
      }
    }
  })

  it('requires each ID once across all DoD', () => {
    const all = withChecks.flatMap((dod) => DOD_REQUIREMENTS[dod].requiredIds)

    expect(new Set(all).size).toBe(all.length)
  })

  it('requires the documented counts', () => {
    const counts: Readonly<Record<DodId, number>> = {
      1: 94,
      2: 7,
      3: 20,
      4: 1,
      5: 5,
      6: REPOSITORIES.length * 2,
      7: 1,
      8: 1,
      9: 0,
      10: 8,
      11: 12,
      12: 10,
      13: 409,
    }

    for (const dod of DOD_IDS) expect(DOD_REQUIREMENTS[dod].requiredIds, `DoD-${dod}`).toHaveLength(counts[dod])
    expect(CATALOG_CHECK_IDS).toContain('catalog/S02c')
    expect(CATALOG_CHECK_IDS).toContain('catalog/S17')
  })
})

describe('DoD-13 audit requirements', () => {
  it('counts every audit item separately when results are absent or partially reported', () => {
    const expected = [
      'audit/RN1/layered-materials',
      'audit/RN2/animated-textures',
      'audit/RN3/entity-animation',
      'audit/RN3/entity-lighting',
      'audit/RN4/sky',
      'audit/RN4/block-outline',
      'audit/RN4/first-person-hand',
      'audit/RN4/break-cracks',
      'audit/RN4/damage-feedback',
      'audit/RN5/texture-filtering',
      'audit/RN7/item-entities',
      'audit/RN7/slot-icons',
      'audit/RN8/particles',
      'audit/RN8/post-processing',
      'audit/RN8/weather',
      'audit/RN9/entity-models',
      'audit/UI1/display-names',
      'audit/UI1/creative-catalog',
      'audit/UI1/recipe-book',
      'audit/UI2/hud-icons',
      'audit/UI2/death-screen',
      'audit/UI2/time-and-hit',
      'audit/UI3/world-creation',
      'audit/UI3/title-screen',
      'audit/UI3/key-labels',
      'audit/UI3/chat-singleplayer',
      'audit/UI3/loading-screen',
      'audit/UI4/localization',
      'audit/UI4/keyboard-navigation',
      'audit/UI4/accessibility-settings',
      'audit/HW2/ui-mounted',
      'audit/HW2/gamepad',
      'audit/HW2/debug-and-screenshot',
      'audit/HW3/click-to-start',
      'audit/HW3/basic-controls',
      'audit/HW3/touch-controls',
      'audit/HW5/no-debug-chrome',
      'audit/HW5/branding',
      'audit/HW5/title-background',
      'audit/K1/block-models',
      'audit/W0-ART/terrain-atlas',
    ]
    expect([...AUDIT_CHECK_IDS].sort()).toEqual(expected.sort())
    expect(SCREEN_CHECK_IDS).toHaveLength(368)

    const empty = evaluateDods({ runs: [], currency: currency() }).find((result) => result.dod === 13)
    expect(empty?.counts.missing).toBe(409)
    for (const id of AUDIT_CHECK_IDS) {
      expect(empty?.issues).toContainEqual({ code: 'absent', id })
      const partial = evaluateDods({ runs: [run([check(id)])], currency: currency() }).find((result) => result.dod === 13)
      expect(partial?.counts.missing, id).toBe(408)
      expect(partial?.issues, id).not.toContainEqual({ code: 'absent', id })
    }
  })
})

describe('classifyCheck', () => {
  it('registers the IDs 55 §3 gives as examples', () => {
    for (const id of ['ux/5', 'journey/J7', 'feature/G2', 'screen/S09/recipeBook/ja/1280', 'ledger/perf/fr-2.2', 'perf/R1', 'compose/C02', 'audio/bgm/night', 'progression/first-iron']) {
      expect(classifyCheck(check(id)).kind, id).toBe('registered')
    }
  })

  it('reports an unknown ID instead of dropping it', () => {
    expect(classifyCheck(check('ux/13'))).toEqual({ kind: 'unregistered', reason: 'unknown-id' })
    expect(classifyCheck(check('feature'))).toEqual({ kind: 'unregistered', reason: 'unknown-id' })
    expect(classifyCheck(check('uxx/1', { group: 'ux' }))).toEqual({ kind: 'unregistered', reason: 'unknown-id' })
  })

  it('reports a group that does not match the ID', () => {
    expect(classifyCheck(check('ux/1', { group: 'journey' }))).toEqual({ kind: 'unregistered', reason: 'group-mismatch' })
  })

  it('lets an exact ID take precedence over its namespace', () => {
    const smoke = classifyCheck(check('live/smoke'))
    const other = classifyCheck(check('live/p17'))

    expect(smoke).toEqual({ kind: 'registered', registration: { group: 'live', dods: [8] } })
    expect(other).toEqual({ kind: 'registered', registration: { group: 'live', dods: [] } })
  })

  it('registers the out-of-scope ledger rows so they are shown, without feeding any DoD', () => {
    for (const id of LEDGER_OUT_OF_SCOPE_IDS) {
      expect(classifyCheck(check(`ledger/${id}`))).toEqual({ kind: 'registered', registration: { group: 'ledger', dods: [] } })
    }
  })

  it('gives every group a place to register', () => {
    const registeredGroups = new Set(
      [
        'ux/1',
        'journey/J1',
        'feature/G1',
        'screen/S01/a/ja/1280',
        'ledger/perf/fr-2.2',
        'content/blocks',
        'catalog/S01',
        'perf/R1',
        'compose/C01',
        'audio/bgm/day',
        'progression/bed',
        'ci/mc-kernel/main',
        'live/smoke',
        'audit/high-1',
      ].map((id) => {
        const classification = classifyCheck(check(id))
        return classification.kind === 'registered' ? classification.registration.group : undefined
      }),
    )

    expect([...registeredGroups].sort()).toEqual([...CHECK_GROUPS].sort())
  })
})

describe('SOURCES', () => {
  it('has one source per repository and workflow', () => {
    const keys = SOURCES.map((source) => `${source.repo}#${source.workflow}`)

    expect(new Set(keys).size).toBe(keys.length)
  })

  it('names only repositories of the run, and fetches every file over https with no credentials', () => {
    for (const source of SOURCES) {
      const [owner, name] = source.repo.split('/')
      expect(owner).toBe(ORGANIZATION)
      expect(REPOSITORIES.some((repository) => repository === name), source.repo).toBe(true)

      const url = new URL(source.location.url)
      expect(url.protocol).toBe('https:')
      expect(url.username + url.password + url.search + url.hash).toBe('')
    }
  })

  it('serves every source as an asset of its repository rolling prerelease, named after the workflow (D-09)', () => {
    for (const source of SOURCES) {
      if (source.workflow === 't0' || source.workflow === 'progression') continue
      expect(source.location, `${source.repo}#${source.workflow}`).toEqual({
        kind: 'release',
        url: `https://github.com/${source.repo}/releases/download/${RELEASE_STATUS_TAG}/${source.workflow}.json`,
      })
    }
  })

  it('publishes mc-host-web T0 measurements as the asset of the status-t0 prerelease', () => {
    const t0 = SOURCES.find((source) => source.repo === `${ORGANIZATION}/mc-host-web` && source.workflow === 't0')

    expect(t0?.location).toEqual({
      kind: 'release',
      url: `https://github.com/${ORGANIZATION}/mc-host-web/releases/download/status-t0/status-v1.json`,
    })
  })

  it('covers every producer named in 55 §3.1', () => {
    const has = (repository: string, workflow: string): boolean =>
      SOURCES.some((source) => source.repo === `${ORGANIZATION}/${repository}` && source.workflow === workflow)

    for (const workflow of ['ci', 'nightly', 'release', 'deploy']) expect(has('mc-host-web', workflow), workflow).toBe(true)
    expect(has('mc-audio', 'ci')).toBe(true)
    expect(has('mc-sim', 'nightly')).toBe(true)
    expect(has('mc-compose', 'ci')).toBe(true)
    expect(has('mc-compose', 'nightly')).toBe(true)
  })
})

describe('isRunFromSource', () => {
  const source = SOURCES[0]
  if (source === undefined) throw new Error('SOURCES is empty')

  it('accepts a file that names the repository and workflow it was fetched for', () => {
    expect(isRunFromSource({ repo: source.repo, workflow: source.workflow }, source)).toBe(true)
  })

  it('refuses a file that speaks for another repository or another workflow', () => {
    expect(isRunFromSource({ repo: `${ORGANIZATION}/mc-kernel`, workflow: source.workflow }, source)).toBe(false)
    expect(isRunFromSource({ repo: source.repo, workflow: 'other' }, source)).toBe(false)
  })
})

describe('SCREEN_STATES', () => {
  it('lists S01 to S34, each with at least one state', () => {
    const screens = Array.from({ length: 34 }, (_unused, index) => `S${String(index + 1).padStart(2, '0')}`)

    expect(Object.keys(SCREEN_STATES)).toEqual(screens)
    for (const [screen, states] of Object.entries(SCREEN_STATES)) {
      expect(states.length, screen).toBeGreaterThan(0)
      expect(new Set(states).size, screen).toBe(states.length)
      for (const state of states) expect(state, `${screen}/${state}`).toMatch(/^[A-Za-z][A-Za-z0-9]*$/)
    }
  })

  it('expands to every state in both languages and both sizes, with no duplicate ID', () => {
    const states = Object.values(SCREEN_STATES).flat().length

    expect(SCREEN_LANGUAGES).toEqual(['ja', 'en'])
    expect(SCREEN_WIDTHS).toEqual(['1280', '844'])
    expect(SCREEN_CHECK_IDS).toHaveLength(states * 4)
    expect(new Set(SCREEN_CHECK_IDS).size).toBe(SCREEN_CHECK_IDS.length)
    expect(SCREEN_CHECK_IDS).toContain('screen/S09/default/ja/1280')
    expect(SCREEN_CHECK_IDS).toContain('screen/S33/fishing/en/844')
  })

  it('pins the provisional state count, so adding or dropping a state is a visible change', () => {
    expect(Object.values(SCREEN_STATES).flat()).toHaveLength(92)
  })
})

describe('publishersOf', () => {
  const host = (workflow: string): { repo: string; workflow: string } => ({ repo: `${ORGANIZATION}/mc-host-web`, workflow })

  it('lets only the host release job publish journey/full', () => {
    expect(publishersOf('journey/full')).toEqual([host('release')])
    expect(isPublishedBy('journey/full', host('release'))).toBe(true)
    expect(isPublishedBy('journey/full', host('nightly'))).toBe(false)
    expect(isPublishedBy('journey/full', { repo: `${ORGANIZATION}/mc-audio`, workflow: 'ci' })).toBe(false)
  })

  it('decides a specific ID before its namespace', () => {
    expect(publishersOf('journey/J7')).toContainEqual(host('nightly'))
    expect(publishersOf('journey/J7')).not.toContainEqual(host('deploy'))
  })

  it('restricts R1 through R6 to T0 while retaining the other performance publishers', () => {
    for (const id of ['perf/R1', 'perf/R2', 'perf/R3', 'perf/R4', 'perf/R5', 'perf/R6']) {
      expect(publishersOf(id), id).toEqual([host('t0')])
    }
    expect(publishersOf('perf/other')).toEqual([host('nightly'), host('release'), host('t0')])
  })

  it('fixes the publisher of the checks that feed a DoD whose spec table names one', () => {
    expect(publishersOf('live/smoke')).toEqual([host('deploy')])
    expect(publishersOf('audio/bgm/night')).toEqual([{ repo: `${ORGANIZATION}/mc-audio`, workflow: 'ci' }])
    expect(publishersOf('progression/first-iron')).toEqual([{ repo: `${ORGANIZATION}/mx-gameplay`, workflow: 'progression' }])
    expect(publishersOf('ci/mc-kernel/main')?.every((publisher) => publisher.repo === `${ORGANIZATION}/mc-compose`)).toBe(true)
    expect(publishersOf('perf/R1')).toContainEqual(host('t0'))
  })

  it('lets the status-site aggregator publish ci/* and compose/*, and nothing else', () => {
    const statusSite = { repo: `${ORGANIZATION}/mc-compose`, workflow: 'status-site' }

    expect(isPublishedBy('ci/mc-kernel/main', statusSite)).toBe(true)
    expect(isPublishedBy('compose/C01', statusSite)).toBe(true)
    expect(isPublishedBy('journey/full', statusSite)).toBe(false)
    expect(isPublishedBy('perf/R1', statusSite)).toBe(false)
  })

  it('leaves the publisher open where 55 §3.1 names none', () => {
    for (const id of ['content/blocks', 'audio/oscillator/main-path']) {
      expect(publishersOf(id), id).toBeUndefined()
      expect(isPublishedBy(id, { repo: `${ORGANIZATION}/mc-kernel`, workflow: 'ci' }), id).toBe(true)
    }
  })

  it('gives the owners D-11 decided: catalog from the host nightly, audit from the host CI, texture tiles from the mc-render CI', () => {
    const publisher = (repository: string, workflow: string) => ({ repo: `${ORGANIZATION}/${repository}`, workflow })

    expect(publishersOf('catalog/S01')).toEqual([publisher('mc-host-web', 'nightly')])
    expect(publishersOf('audit/high-1')).toEqual([publisher('mc-host-web', 'ci')])
    expect(publishersOf('content/texture-tiles')).toEqual([publisher('mc-render', 'ci')])
    expect(isPublishedBy('catalog/S01', publisher('mc-host-web', 'ci'))).toBe(false)
    expect(isPublishedBy('content/texture-tiles', publisher('mc-kernel', 'ci'))).toBe(false)
  })

  it('names no source for mc-server, mc-noise and mc-dev-meta: they publish only the ci/* checks the aggregator reads (D-11)', () => {
    for (const repository of ['mc-server', 'mc-noise', 'mc-dev-meta']) {
      expect(SOURCES.some((source) => source.repo === `${ORGANIZATION}/${repository}`), repository).toBe(false)
    }
  })

  it('gives every fixed publisher a source that exists in SOURCES', () => {
    const published = (repo: string, workflow: string): boolean =>
      SOURCES.some((source) => source.repo === repo && source.workflow === workflow)
    const ids = [
      'journey/full',
      'journey/J1',
      'ux/1',
      'screen/S01/firstRun/ja/1280',
      'feature/G1',
      'perf/R1',
      'perf/P01',
      'live/smoke',
      'audio/recording/a',
      'audio/bgm/day',
      'progression/bed',
      'compose/C01',
      'catalog/S01',
      'audit/high-1',
      'content/texture-tiles',
    ]
    for (const id of ids) {
      for (const publisher of publishersOf(id) ?? []) {
        // `ci/*` and `compose/*` are built by the aggregator from the API, so their
        // `status-site` publisher has no file to fetch.
        if (publisher.workflow === 'status-site') continue
        expect(published(publisher.repo, publisher.workflow), `${id} from ${publisher.repo}#${publisher.workflow}`).toBe(true)
      }
    }
  })
})
