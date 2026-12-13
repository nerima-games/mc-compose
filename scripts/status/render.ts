/**
 * render.ts — draws the status site's single self-contained HTML page from a
 * `Report` (docs/ux/55 §4.2, §5). The module is pure: no network, no clock
 * read, no file I/O. `Report` already carries every timestamp it needs, so
 * nothing here calls `Date.now()` or `new Date()` with no argument; the only
 * clock work is formatting the instants the aggregator recorded.
 *
 * The site shows a fixed grid of thirteen DoD cards. A card draws the verdict
 * this module is given (`DodResult`) and never decides one itself (55: "書かな
 * いもの: 判定"). It links evidence the aggregator already turned into issues:
 * the check IDs an issue references, found in `report.runs`, become a GitHub
 * file link and the run's own page, plus any `https://` URL an evidence caption
 * carries (the synthesized `ci/*` checks carry the real CI run URL there).
 *
 * Every string that could have come from a fetched file — reasons, captions,
 * repository and workflow names, versions, check IDs — passes through
 * `escapeHtml` at the point it is embedded.
 */
import { Result } from 'effect'
import type { Report } from './aggregate'
import type { DodIssue, DodResult, DodVerdict } from './dod-rules'
import { DOD_IDS, RELEASE_STATUS_TAG, isPublishedBy, type DodId } from './registry'
import { decodeStatusRun } from './schema'

const MC_COMPOSE_REPO = 'nerima-games/mc-compose'

/** docs/ux/55 §4.2: the five verdicts, symbol and Japanese label. */
type VerdictDisplay = { readonly symbol: string; readonly label: string }

const VERDICT_DISPLAY: Readonly<Record<DodVerdict, VerdictDisplay>> = {
  pass: { symbol: '✓', label: '合格' },
  fail: { symbol: '✕', label: '不合格' },
  missing: { symbol: '―', label: '未取得' },
  unmeasurable: { symbol: '?', label: '測れない' },
  stale: { symbol: '◷', label: '古い' },
}

/** docs/ux/55 §5.1: the short name of each DoD, in order. */
const DOD_NAMES: Readonly<Record<DodId, string>> = {
  1: '対象の台帳 94 行',
  2: '登録数と ID',
  3: '検証カタログ',
  4: 'エンドまで通しで遊ぶ',
  5: '性能',
  6: '全リポジトリの CI',
  7: '2 時間',
  8: '公開 URL で遊べる',
  9: '受け入れ',
  10: '音',
  11: 'UX 12 シナリオ',
  12: '進行の目標',
  13: '見た目と手触り',
}

export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

/** A caption URL runs from `https://` to the first whitespace, `)` or `]`. */
const URL_PATTERN = /https:\/\/[^\s)\]]+/g

const emptyCounts = (): Record<DodVerdict, number> => ({ pass: 0, fail: 0, missing: 0, unmeasurable: 0, stale: 0 })

/** The label a card shows; DoD-9 `missing` reads "まだ承認されていません" (55 §5.1). */
const verdictLabel = (result: DodResult): string =>
  result.dod === 9 && result.verdict === 'missing' ? 'まだ承認されていません' : VERDICT_DISPLAY[result.verdict].label

const verdictClass = (verdict: DodVerdict): string => `card--${verdict}`

const formatInstant = (iso: string): string => {
  const parsed = new Date(iso)
  return Number.isFinite(parsed.getTime()) ? parsed.toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'medium' }) : iso
}

/** One concise Japanese sentence per `DodIssue`, values escaped. */
const issueReason = (issue: DodIssue): string => {
  switch (issue.code) {
    case 'absent':
      return `${escapeHtml(issue.id)} の結果がありません`
    case 'check': {
      const label = VERDICT_DISPLAY[issue.verdict].label
      const reason =
        (issue.verdict === 'unmeasurable' || issue.verdict === 'fail') && issue.reason !== undefined
          ? `（${escapeHtml(issue.reason)}）`
          : ''
      return `${escapeHtml(issue.id)} は${label}です${reason}`
    }
    case 'coverage':
      return `${escapeHtml(issue.prefix)} の結果が ${issue.min} 件に足りません（現在 ${issue.found} 件）`
    case 'qa-state-changes':
      return `${escapeHtml(issue.id)} が QA 状態を ${issue.count} 回変更しています`
    case 'no-video':
      return `${escapeHtml(issue.id)} に録画（動画）がありません`
    case 'unauthorized-publisher':
      return `${escapeHtml(issue.id)} は ${escapeHtml(issue.repo)}#${escapeHtml(issue.workflow)} から公開されており、許可された公開元ではありません`
    case 'no-acceptance-environment':
      return 'まだ承認されていません（GitHub の Environment release で承認します）'
    case 'no-candidate-version':
      return '候補バージョンがありません'
    case 'no-decision':
      return `バージョン ${escapeHtml(issue.version)} に対する承認の決定がありません`
    case 'decision-for-other-version':
      return `別のバージョン ${escapeHtml(issue.version)} への承認があります`
    case 'rejected':
      return `バージョン ${escapeHtml(issue.version)} は ${escapeHtml(issue.decidedBy)} によって却下されました`
    case 'acceptance-unreadable':
      return `承認の記録を読めませんでした（${escapeHtml(issue.reason)}）`
  }
}

/** The check IDs whose evidence a card links, taken from the issues that carry one. */
const issueCheckIds = (issues: ReadonlyArray<DodIssue>): ReadonlyArray<string> => {
  const ids: string[] = []
  for (const issue of issues) {
    if (
      issue.code === 'absent' ||
      issue.code === 'check' ||
      issue.code === 'qa-state-changes' ||
      issue.code === 'no-video' ||
      issue.code === 'unauthorized-publisher'
    ) {
      ids.push(issue.id)
    }
  }
  return ids
}

/** The caption with every `https://` URL inlined as a link, or `undefined` when it has none. */
const renderCaption = (caption: string): string | undefined => {
  const parts: string[] = []
  let cursor = 0
  let found = false
  for (const match of caption.matchAll(URL_PATTERN)) {
    found = true
    const url = match[0] ?? ''
    const index = match.index ?? cursor
    parts.push(escapeHtml(caption.slice(cursor, index)))
    parts.push(`<a href="${escapeHtml(url)}" rel="noopener">${escapeHtml(url)}</a>`)
    cursor = index + url.length
  }
  if (!found) return undefined
  parts.push(escapeHtml(caption.slice(cursor)))
  return parts.join('')
}

type EvidenceItem = { readonly key: string; readonly html: string }

const JOURNEY_FULL_ID = 'journey/full'

/**
 * The recording of the latest `journey/full` pass, as a download link on the
 * host's rolling `status-v1` prerelease (55 §3: evidence is attached there).
 * Only the registry's publisher for the check may speak for it, so a run from
 * another source cannot plant a link.
 */
const journeyVideoLink = (report: Report): string | undefined => {
  let best: { readonly measuredAt: number; readonly repo: string; readonly path: string } | undefined
  for (const run of report.runs) {
    if (!isPublishedBy(JOURNEY_FULL_ID, run)) continue
    for (const check of run.checks) {
      if (check.id !== JOURNEY_FULL_ID || check.verdict !== 'pass') continue
      const video = check.evidence.find((item) => item.kind === 'video')
      const measuredAt = Date.parse(check.measuredAt)
      if (video === undefined || !Number.isFinite(measuredAt)) continue
      if (best === undefined || measuredAt > best.measuredAt) best = { measuredAt, repo: run.repo, path: video.path }
    }
  }
  if (best === undefined) return undefined
  const href = `https://github.com/${best.repo}/releases/download/${RELEASE_STATUS_TAG}/${encodeURI(best.path)}`
  return `<a href="${escapeHtml(href)}" rel="noopener">通しプレイの動画（${escapeHtml(best.path)}）</a>`
}

const evidenceItems = (report: Report, result: DodResult): ReadonlyArray<EvidenceItem> => {
  const items: EvidenceItem[] = []
  const seen = new Set<string>()
  const push = (key: string, html: string): void => {
    if (seen.has(key)) return
    seen.add(key)
    items.push({ key, html })
  }
  if (result.dod === 4 && result.verdict === 'pass') {
    const video = journeyVideoLink(report)
    if (video !== undefined) push('journey-video', video)
  }
  for (const id of issueCheckIds(result.issues)) {
    for (const run of report.runs) {
      for (const check of run.checks) {
        if (check.id !== id) continue
        const file = check.testRef.file
        const line = check.testRef.line
        const fileText = `${file}${line === undefined ? '' : `:${line}`}`
        if (file.includes('..')) {
          push(`file:${file}`, `\`${escapeHtml(fileText)}\``)
        } else {
          const fileHref = `https://github.com/${run.repo}/blob/${run.commit}/${file}${line === undefined ? '' : `#L${line}`}`
          push(`file:${fileHref}`, `<a href="${escapeHtml(fileHref)}" rel="noopener">${escapeHtml(fileText)}</a>`)
        }
        if (run.runUrl.startsWith('https://')) {
          push(`run:${run.runUrl}`, `<a href="${escapeHtml(run.runUrl)}" rel="noopener">${escapeHtml(run.runUrl)}</a>`)
        } else {
          push(`run:${run.runUrl}`, escapeHtml(run.runUrl))
        }
        for (const evidence of check.evidence) {
          if (evidence.caption === undefined) continue
          const html = renderCaption(evidence.caption)
          if (html === undefined) continue
          push(`caption:${evidence.caption}`, html)
        }
      }
    }
  }
  return items
}

const countsSummary = (counts: Readonly<Record<DodVerdict, number>>): string =>
  `合格 ${counts.pass} / 不合格 ${counts.fail} / 未取得 ${counts.missing} / 測れない ${counts.unmeasurable} / 古い ${counts.stale}`

const renderCard = (report: Report, result: DodResult): string => {
  const display = VERDICT_DISPLAY[result.verdict]
  const label = verdictLabel(result)
  const reasons = result.issues.map((issue) => `<li>${issueReason(issue)}</li>`).join('')
  const evidence = evidenceItems(report, result)
    .map((item) => `<li>${item.html}</li>`)
    .join('')
  const reasonsHtml = reasons === '' ? '' : `<ul class="card-reasons">${reasons}</ul>`
  const evidenceHtml = evidence === '' ? '' : `<ul class="card-evidence">${evidence}</ul>`
  return [
    `<article class="card ${verdictClass(result.verdict)}" data-dod="${result.dod}" data-verdict="${result.verdict}">`,
    `  <h2 class="card-heading"><span class="card-symbol" aria-hidden="true">${display.symbol}</span>`,
    `    <span class="card-number">${result.dod}</span><span class="card-name">${escapeHtml(DOD_NAMES[result.dod])}</span></h2>`,
    `  <p class="card-verdict">${escapeHtml(label)}</p>`,
    `  <p class="card-counts">${countsSummary(result.counts)}</p>`,
    `  ${reasonsHtml}`,
    `  ${evidenceHtml}`,
    '</article>',
  ].join('\n')
}

const renderFailures = (title: string, failures: Report['failed']): string => {
  const rows = failures
    .map((failure) => `<li><code>${escapeHtml(failure.repo)}</code> <code>${escapeHtml(failure.workflow)}</code> — ${escapeHtml(failure.reason)}</li>`)
    .join('')
  const body = rows === '' ? '' : `<ul class="failure-list">${rows}</ul>`
  return `<section class="failures"><h2>${escapeHtml(title)} ${failures.length} 件</h2>${body}</section>`
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Validates a parsed JSON value before it is trusted as a `Report`. The schema
 * is enforced upstream by `build.ts`; this is the fail-closed check the CLI runs
 * on whatever it is handed, so a malformed file is refused before rendering.
 */
export const validateReport = (value: unknown): string | undefined => {
  if (!isRecord(value)) return '入力が status レポートのオブジェクトではありません'

  const runs = value['runs']
  if (!Array.isArray(runs)) return 'runs が配列ではありません'
  for (let index = 0; index < runs.length; index += 1) {
    const decoded = decodeStatusRun(runs[index])
    if (Result.isFailure(decoded)) return `runs[${index}] を検証できませんでした: ${decoded.failure.message}`
  }

  const dods = value['dods']
  if (!Array.isArray(dods)) return 'dods が配列ではありません'
  for (let index = 0; index < dods.length; index += 1) {
    const item = dods[index]
    if (!isRecord(item)) return `dods[${index}] がオブジェクトではありません`
    const dod = item['dod']
    if (typeof dod !== 'number' || !(DOD_IDS as readonly number[]).includes(dod)) return `dods[${index}].dod が正しくありません`
    const verdict = item['verdict']
    if (typeof verdict !== 'string' || !Object.hasOwn(VERDICT_DISPLAY, verdict)) return `dods[${index}].verdict が正しくありません`
    if (!Array.isArray(item['issues'])) return `dods[${index}].issues が配列ではありません`
    if (!isRecord(item['counts'])) return `dods[${index}].counts がオブジェクトではありません`
  }

  return undefined
}

export const renderHtml = (report: Report): string => {
  const counts = emptyCounts()
  const byDod = new Map<DodId, DodResult>()
  for (const result of report.dods) {
    counts[result.verdict] += 1
    byDod.set(result.dod, result)
  }

  const mainSha = report.currency.mainCommits[MC_COMPOSE_REPO]
  const shaShort = mainSha === undefined ? '不明' : mainSha.slice(0, 7)
  const published = report.currency.publishedVersion ?? 'なし'
  const now = formatInstant(new Date(report.currency.now).toISOString())
  const generatedAt = escapeHtml(report.generatedAt)

  const headline =
    counts.pass === 13
      ? `リリース条件をすべて満たしています${report.currency.publishedVersion === undefined ? '' : `（v${escapeHtml(report.currency.publishedVersion)}）`}`
      : `リリース条件 13 のうち ${counts.pass} を満たしています`
  const detail = `不合格 ${counts.fail} · 古い ${counts.stale} · 未取得 ${counts.missing}`
  const conclusionClass = counts.pass === 13 ? 'conclusion--pass' : counts.fail > 0 ? 'conclusion--fail' : 'conclusion--partial'

  const cards = DOD_IDS.map((dod) => renderCard(report, byDod.get(dod) ?? { dod, verdict: 'missing', counts: emptyCounts(), total: 0, issues: [] })).join('\n')

  return [
    '<!doctype html>',
    '<html lang="ja">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <title>ツミキの大地 — 現状</title>',
    '  <style>',
    '    :root { color-scheme: light dark; }',
    '    * { box-sizing: border-box; }',
    '    body {',
    '      margin: 0;',
    '      padding: 12px;',
    '      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;',
    '      background: #f5f6f8;',
    '      color: #1b1d21;',
    '    }',
    '    @media (prefers-color-scheme: dark) { body { background: #141518; color: #e4e6eb; } }',
    '    .band { margin-bottom: 12px; }',
    '    .band h1 { margin: 0 0 6px; font-size: 20px; }',
    '    .band-meta { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; display: flex; flex-wrap: wrap; gap: 4px 12px; }',
    '    .conclusion { padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; }',
    '    .conclusion h2 { margin: 0 0 4px; font-size: 16px; }',
    '    .conclusion p { margin: 0; font-size: 13px; }',
    '    .conclusion--pass { background: #e6f4ea; }',
    '    .conclusion--fail { background: #fdecea; }',
    '    .conclusion--partial { background: #fef7e0; }',
    '    @media (prefers-color-scheme: dark) { .conclusion--pass { background: #12261a; } .conclusion--fail { background: #2a1215; } .conclusion--partial { background: #2b2413; } }',
    '    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }',
    '    .card { border: 1px solid; border-radius: 8px; padding: 10px; overflow-wrap: anywhere; }',
    '    .card-heading { display: flex; align-items: baseline; gap: 6px; margin: 0 0 6px; font-size: 14px; }',
    '    .card-symbol { font-size: 18px; }',
    '    .card-number { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }',
    '    .card-name { font-weight: 600; }',
    '    .card-verdict { margin: 0 0 6px; font-weight: 600; }',
    '    .card-counts { margin: 0 0 6px; font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }',
    '    .card ul { margin: 0; padding-left: 18px; font-size: 12px; }',
    '    .card li { margin: 2px 0; }',
    '    .card a { color: inherit; }',
    '    .card--pass { border-color: #2e7d32; }',
    '    .card--pass .card-verdict { color: #2e7d32; }',
    '    .card--fail { border-color: #c62828; }',
    '    .card--fail .card-verdict { color: #c62828; }',
    '    .card--missing { border-color: #9aa0a6; }',
    '    .card--missing .card-verdict { color: #9aa0a6; }',
    '    .card--unmeasurable { border-color: #9aa0a6; border-style: dashed; }',
    '    .card--unmeasurable .card-verdict { color: #9aa0a6; }',
    '    .card--stale { border-color: #ef6c00; }',
    '    .card--stale .card-verdict { color: #ef6c00; }',
    '    @media (prefers-color-scheme: dark) {',
    '      .card--pass { border-color: #81c995; } .card--pass .card-verdict { color: #81c995; }',
    '      .card--fail { border-color: #f28b82; } .card--fail .card-verdict { color: #f28b82; }',
    '      .card--missing, .card--unmeasurable { border-color: #9aa0a6; } .card--missing .card-verdict, .card--unmeasurable .card-verdict { color: #9aa0a6; }',
    '      .card--stale { border-color: #fdd663; } .card--stale .card-verdict { color: #fdd663; }',
    '    }',
    '    .failures { margin-top: 16px; font-size: 13px; }',
    '    .failures h2 { font-size: 15px; }',
    '    .failure-list { padding-left: 20px; }',
    '    .failure-list code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <header class="band">',
    '    <h1>ツミキの大地 — 現状</h1>',
    `    <p class="band-meta"><span>${escapeHtml(now)} 時点</span><span>生成 ${generatedAt}</span><span>main ${escapeHtml(shaShort)}</span><span>公開 ${escapeHtml(published)}</span></p>`,
    '  </header>',
    `  <section class="conclusion ${conclusionClass}"><h2>${escapeHtml(headline)}</h2><p>${escapeHtml(detail)}</p></section>`,
    '  <main class="grid">',
    cards,
    '  </main>',
    renderFailures('取得できなかった結果', report.failed),
    renderFailures('読めなかった結果', report.unreadable),
    '</body>',
    '</html>',
    '',
  ].join('\n')
}
