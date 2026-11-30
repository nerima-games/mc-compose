/**
 * site.ts — the `status:site` CLI. It reads the JSON `Report` that
 * `status:build` printed on stdin, renders the self-contained HTML page, and
 * writes that HTML to stdout. It is fail-closed: JSON that does not parse, or
 * an input whose shape the renderer cannot read, exits 1 with a message on
 * stderr instead of emitting a half-rendered page.
 *
 * The schema itself is enforced upstream (build.ts decodes every fetched file
 * with schema.ts); this tool trusts that boundary and just renders.
 */
import type { Report } from './aggregate'
import { renderHtml } from './render'

const readStdin = async (): Promise<string> => {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
  }
  return Buffer.concat(chunks).toString('utf8')
}

const fail = (message: string): number => {
  process.stderr.write(`status:site: ${message}\n`)
  return 1
}

const main = async (): Promise<number> => {
  let raw: string
  try {
    raw = await readStdin()
  } catch (error) {
    return fail(`stdin を読めませんでした: ${error instanceof Error ? error.message : String(error)}`)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    return fail(`stdin が JSON ではありません: ${error instanceof Error ? error.message : String(error)}`)
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return fail('入力が status レポートのオブジェクトではありません')
  }

  try {
    process.stdout.write(renderHtml(parsed as Report))
    return 0
  } catch (error) {
    return fail(`レンダリングに失敗しました: ${error instanceof Error ? error.message : String(error)}`)
  }
}

process.exit(await main())
