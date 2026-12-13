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
import { escapeHtml, renderHtml, validateReport } from '../../scripts/status/render'
import { check, currency, journeyVideo, run } from './fixtures'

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

// The scheme is held in a variable so oxlint's `no-script-url` (which flags
// literals that start with "javascript:") leaves the fixture alone; the value
// is `javascript:alert(1)`.
const JS_SCHEME = 'javascript'
const SCRIPT_ALERT = `${JS_SCHEME}:alert(1)`

describe('escapeHtml', () => {
  it('escapes every character that can end an HTML context', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;')
  })
})

describe('renderHtml', () => {
  it('renders the DoD-1 heading and the calculated 94-row breakdown', () => {
    const dods = DOD_IDS.map((dod) => dod === 1
      ? { ...dodResult(1), counts: { pass: 3, fail: 1, missing: 88, unmeasurable: 1, stale: 1 }, total: 94 }
      : dodResult(dod))
    const html = renderHtml(report({ dods }))
    expect(html).toContain('対象の台帳 94 行')
    expect(html).toContain('合格 3 / 不合格 1 / 未取得 88 / 測れない 1 / 古い 1')
  })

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

  it('paints the conclusion band green when all pass, red when any fail, orange otherwise', () => {
    const allPass = DOD_IDS.map((dod) => dodResult(dod, 'pass'))
    const oneFail = allPass.map((result) => (result.dod === 1 ? dodResult(1, 'fail') : result))
    const someMissing = DOD_IDS.map((dod) => dodResult(dod, 'missing'))

    expect(renderHtml(report({ dods: allPass }))).toContain('class="conclusion conclusion--pass"')
    expect(renderHtml(report({ dods: oneFail }))).toContain('class="conclusion conclusion--fail"')
    expect(renderHtml(report({ dods: someMissing }))).toContain('class="conclusion conclusion--partial"')
  })

  it('styles the fail band red in light and dark mode', () => {
    const html = renderHtml(report({ dods: DOD_IDS.map((dod) => dodResult(dod, dod === 1 ? 'fail' : 'pass')) }))
    expect(html).toContain('.conclusion--fail { background: #fdecea; }')
    expect(html).toContain('.conclusion--fail { background: #2a1215; }')
  })

  it('shows the escaped reason for an unmeasurable or failed check', () => {
    const dods = DOD_IDS.map((dod) =>
      dod === 1
        ? dodResult(1, 'fail', [{ code: 'check', id: 'ux/1', verdict: 'fail', reason: '<b>broke</b>' }])
        : dod === 2
          ? dodResult(2, 'unmeasurable', [{ code: 'check', id: 'perf/R2', verdict: 'unmeasurable', reason: 'no SwiftShader' }])
          : dodResult(dod, 'pass'),
    )
    const html = renderHtml(report({ dods }))
    expect(html).toContain('ux/1 は不合格です（&lt;b&gt;broke&lt;/b&gt;）')
    expect(html).toContain('perf/R2 は測れないです（no SwiftShader）')
  })

  it('links only https:// caption URLs, escapes quotes, and never links javascript:', () => {
    const runs = [
      run([
        check('ux/1', {
          evidence: [{ kind: 'log', path: 'ci-run', caption: 'see https://github.com/a/b and "quoted" javascript:alert(1)' }],
        }),
      ]),
    ]
    const dods = [dodResult(1, 'fail', [{ code: 'check', id: 'ux/1', verdict: 'fail' }])]
    const html = renderHtml(report({ dods, runs }))
    expect(html).toContain('<a href="https://github.com/a/b" rel="noopener">https://github.com/a/b</a>')
    expect(html).toContain('&quot;quoted&quot;')
    expect(html).not.toContain('href="javascript:')
  })

  it('does not link a testRef.file that contains ..', () => {
    const runs = [run([check('ux/1', { testRef: { file: '../secret.ts', line: 1 } })])]
    const dods = [dodResult(1, 'fail', [{ code: 'check', id: 'ux/1', verdict: 'fail' }])]
    const html = renderHtml(report({ dods, runs }))
    expect(html).toContain('../secret.ts:1')
    expect(html).not.toContain('/blob/')
  })

  it('does not link a runUrl that is not https://', () => {
    const runs = [run([check('ux/1')], { runUrl: SCRIPT_ALERT })]
    const dods = [dodResult(1, 'fail', [{ code: 'check', id: 'ux/1', verdict: 'fail' }])]
    const html = renderHtml(report({ dods, runs }))
    expect(html).not.toContain('href="javascript:')
    expect(html).toContain(SCRIPT_ALERT)
  })

  it('uses 未取得, not 未実装, in the conclusion detail', () => {
    const html = renderHtml(report())
    expect(html).toContain('未取得')
    expect(html).not.toContain('未実装')
  })
})

describe('journey/full video link', () => {
  const HOST_RELEASE = { repo: 'nerima-games/mc-host-web', workflow: 'release' }
  const videoHref = 'https://github.com/nerima-games/mc-host-web/releases/download/status-v1/journey-full.webm'
  const dod4 = (verdict: DodVerdict) => [dodResult(4, verdict)]

  it('links the recording on the DoD-4 card when journey/full passes', () => {
    const runs = [run([check('journey/full', { evidence: [journeyVideo] })], HOST_RELEASE)]
    const html = renderHtml(report({ dods: dod4('pass'), runs }))
    expect(html).toContain(`<a href="${videoHref}" rel="noopener">`)
  })

  it('shows no link when journey/full is not a pass', () => {
    const runs = [run([check('journey/full', { verdict: 'fail', reason: 'x', evidence: [journeyVideo] })], HOST_RELEASE)]
    const html = renderHtml(report({ dods: dod4('fail'), runs }))
    expect(html).not.toContain('journey-full.webm')
  })

  it('shows no link when the card is not a pass even if an older run passed', () => {
    const runs = [run([check('journey/full', { evidence: [journeyVideo] })], HOST_RELEASE)]
    const html = renderHtml(report({ dods: dod4('stale'), runs }))
    expect(html).not.toContain('journey-full.webm')
  })

  it('ignores a journey/full result from a source the registry does not allow', () => {
    const runs = [run([check('journey/full', { evidence: [journeyVideo] })], { repo: 'nerima-games/mc-render', workflow: 'ci' })]
    const html = renderHtml(report({ dods: dod4('pass'), runs }))
    expect(html).not.toContain('journey-full.webm')
  })

  it('shows no link when the passing check has no video or an unreadable time', () => {
    const noVideo = run([check('journey/full')], HOST_RELEASE)
    const badTime = run([check('journey/full', { evidence: [journeyVideo], measuredAt: 'not a time' })], HOST_RELEASE)
    const html = renderHtml(report({ dods: dod4('pass'), runs: [noVideo, badTime] }))
    expect(html).not.toContain('journey-full.webm')
  })

  it('links the newest passing recording and escapes the path', () => {
    const older = run([check('journey/full', { evidence: [journeyVideo], measuredAt: '2026-11-30T00:00:00Z' })], HOST_RELEASE)
    const newer = run(
      [check('journey/full', { evidence: [{ kind: 'video', path: 'v2 "x".webm' }], measuredAt: '2026-12-01T00:00:00Z' })],
      HOST_RELEASE,
    )
    const html = renderHtml(report({ dods: dod4('pass'), runs: [newer, older] }))
    expect(html).toContain('status-v1/v2%20%22x%22.webm')
    expect(html).not.toContain('status-v1/journey-full.webm')
    expect(html).toContain('通しプレイの動画（v2 &quot;x&quot;.webm）')
  })

  it('escapes markup and entities in the path in both the href and the label', () => {
    const path = `a&b'<i>.webm`
    const runs = [run([check('journey/full', { evidence: [{ kind: 'video', path }] })], HOST_RELEASE)]
    const html = renderHtml(report({ dods: dod4('pass'), runs }))
    expect(html).toContain(`status-v1/a&amp;b&#39;%3Ci%3E.webm"`)
    expect(html).toContain('通しプレイの動画（a&amp;b&#39;&lt;i&gt;.webm）')
    expect(html).not.toContain('<i>')
  })

  it('draws the link only on the DoD-4 card', () => {
    const runs = [run([check('journey/full', { evidence: [journeyVideo] })], HOST_RELEASE)]
    const html = renderHtml(report({ dods: [dodResult(1, 'pass')], runs }))
    expect(html).not.toContain('journey-full.webm')
  })
})

describe('validateReport', () => {
  it('accepts an empty report', () => {
    expect(validateReport(report())).toBeUndefined()
  })
  it('rejects a non-object', () => {
    expect(validateReport(null)).toContain('オブジェクト')
    expect(validateReport([])).toContain('オブジェクト')
  })
  it('rejects a run whose runUrl is not the https github.com run page', () => {
    const bad = report({ runs: [run([check('ux/1')], { runUrl: SCRIPT_ALERT })] })
    expect(validateReport(bad)).toContain('runs[0]')
  })
  it('rejects a run with a .. testRef.file', () => {
    const bad = report({ runs: [run([check('ux/1', { testRef: { file: '../x.ts' } })])] })
    expect(validateReport(bad)).toContain('runs[0]')
  })
  it('rejects a dod with an unknown verdict', () => {
    const bad = { runs: [], dods: [{ dod: 1, verdict: 'evil', counts: EMPTY_COUNTS, total: 1, issues: [] }] }
    expect(validateReport(bad)).toContain('dods[0]')
  })
})
