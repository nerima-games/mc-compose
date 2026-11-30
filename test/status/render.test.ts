/**
 * Tests for `scripts/status/render.ts`: a `Report` goes in, a self-contained
 * HTML page comes out. The cases that matter are the ones a renderer could get
 * wrong silently — dropping the fixed thirteen cards when the report is empty,
 * leaking a fetched string into the HTML, or showing a fetch failure as a pass.
 */
import { describe, expect, it } from '@effect/vitest'
import type { Report } from '../../scripts/status/aggregate'
import type { DodResult, DodVerdict } from '../../scripts/status/dod-rules'
import { DOD_IDS, type DodId } from '../../scripts/status/registry'
import { escapeHtml, renderHtml } from '../../scripts/status/render'
import { currency } from './fixtures'

const EMPTY_COUNTS: Record<DodVerdict, number> = { pass: 0, fail: 0, missing: 0, unmeasurable: 0, stale: 0 }

const countsOf = (verdict: DodVerdict): Record<DodVerdict, number> => ({ ...EMPTY_COUNTS, [verdict]: 1 })

const dodResult = (dod: DodId, verdict: DodVerdict = 'missing', issues: DodResult['issues'] = []): DodResult => ({
  dod,
  verdict,
  counts: countsOf(verdict),
  total: 1,
  issues,
})

const report = (overrides: Partial<Report> = {}): Report => ({
  generatedAt: '2026-12-01T12:00:00.000Z',
  currency: currency(),
  acceptance: undefined,
  dods: DOD_IDS.map((dod) => dodResult(dod, 'missing')),
  runs: [],
  unreadable: [],
  failed: [],
  ...overrides,
})

describe('escapeHtml', () => {
  it('escapes every character that can end an HTML context', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;')
  })
})

describe('renderHtml', () => {
  it('draws all thirteen cards even when the report has nothing', () => {
    const html = renderHtml(report())
    expect(html.match(/data-dod="/g)).toHaveLength(13)
    for (const dod of DOD_IDS) expect(html).toContain(`data-dod="${dod}"`)
    expect(html).toContain('未取得')
  })

  it('renders every verdict label on the card verdict line', () => {
    const dods = DOD_IDS.map((dod) => {
      const verdict: DodVerdict =
        dod === 1 ? 'pass' : dod === 2 ? 'fail' : dod === 3 ? 'unmeasurable' : dod === 4 ? 'stale' : 'missing'
      return dodResult(dod, verdict)
    })
    const html = renderHtml(report({ dods }))
    // Pin the label to the verdict paragraph, not the counts summary, which
    // repeats the same words on every card and would mask a wrong mapping.
    expect(html).toContain('<p class="card-verdict">合格</p>')
    expect(html).toContain('<p class="card-verdict">不合格</p>')
    expect(html).toContain('<p class="card-verdict">測れない</p>')
    expect(html).toContain('<p class="card-verdict">古い</p>')
    expect(html).toContain('<p class="card-verdict">未取得</p>')
  })

  it('labels DoD-9 missing as まだ承認されていません', () => {
    const html = renderHtml(report())
    expect(html).toContain('まだ承認されていません')
  })

  it('escapes a fetched reason instead of letting it through as markup', () => {
    const html = renderHtml(
      report({ failed: [{ repo: 'nerima-games/x', workflow: 'ci', reason: '<script>alert(1)</script> & "quoted"' }] }),
    )
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&amp;')
    expect(html).toContain('&quot;')
  })

  it('lists failed and unreadable results instead of showing them as a pass', () => {
    const html = renderHtml(
      report({
        failed: [{ repo: 'nerima-games/alpha', workflow: 'nightly', reason: 'HTTP 404' }],
        unreadable: [{ repo: 'nerima-games/beta', workflow: 'release', reason: 'bad schema' }],
      }),
    )
    expect(html).toContain('取得できなかった結果 1 件')
    expect(html).toContain('読めなかった結果 1 件')
    expect(html).toContain('nerima-games/alpha')
    expect(html).toContain('nightly')
    expect(html).toContain('HTTP 404')
    expect(html).toContain('nerima-games/beta')
    expect(html).toContain('bad schema')
  })
})
