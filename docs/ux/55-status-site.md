# 55 現状サイト — システムが確かめたことを GitHub Pages に描画する

**目的**: 人が画面を操作して確かめる代わりに、各リポジトリの CI が確かめた結果を 1 か所に集め、**今この版で何ができていて何ができていないか**をそのまま描画する。
人はこのサイトを読むだけで、リリースできるか（DoD-1〜13）、どの導線が通るか、どの画面がどう見えるか、どこが遅いかが分かる。

- **URL**: `https://nerima-games.github.io/mc-compose/`（mc-compose の project site。85 §1 GP6 を置き換え）
- **所有**: mc-compose（集約・判定の規則・描画）。結果を出すのは各パッケージの CI。compose の `src/` は変えない（`scripts/status/` と `status-site/` を足す）
- **読む人**: 開発者、リリースを判断する人（DoD-9）
- **書かないもの**: 判定。合否はテストが決め、サイトはそれを描画するだけ。サイトの上で合否を変える手段は作らない

---

## 1. 人の確認を置き換えたもの

| これまでの人の確認 | 置き換え | サイトでの見え方 |
|---|---|---|
| V01 オーバーレイで人が合否を押す（DoD-11） | Playwright の判定（50 §2） | V02 導線 |
| UX#5「説明していない初心者」 | **初心者の運転手**（50 §2.1）: 画面の文字と役割だけで遊ぶ | V02 導線（迷った回数つき） |
| DoD-4 の通しプレイを人が録画 | 実入力の運転手が通しで遊び、Playwright が録画（50 §3） | V02 導線（段階ごとに動画の位置へ飛べる） |
| DoD-7 の 2 時間プレイ | 運転手の 2 時間の巡回（80 P10） | V01 概要・V04 性能 |
| DoD-10 の聴取 | 録音の自動解析（§6） | V06 音（再生もできる） |
| DoD-13 のスクリーンショットの判断 | 基準画像との比較（§5.3）。基準画像の更新は PR のレビューで行う | V03 画面（基準・今・差分） |
| U8 色覚補正の見た目 | 模擬変換をかけた画面の色差（50 §2.2） | V03 画面（模擬変換の切り替え） |
| 「止まって見えないか」「読めるか」 | 進捗の更新間隔（80 P13）、文字のあふれ検査・コントラスト（50 §2.2） | V02・V03 |
| V02 のレポートと JSON の書き出し | `status/v1` の JSON（§3）とこのサイト | 全ページ |
| V03 ゲーム内の性能モニタ | 80 のシナリオの記録 | V04 性能 |

DoD-9 の受け入れの判断は、2026-11-22 に利用者がオーケストレータへ任せた（I-56）。オーケストレータは、状況サイトで DoD-1〜8・10〜13 が合格していること、独立した検証のエージェントが状況サイトの値と実物を突き合わせて食い違いが無いこと、未解決の critical/important の指摘が無いこと、商標の再確認が済んでいること、公開 URL の煙テストが通っていることの 5 つを満たすときだけ承認する。承認は GitHub の Environment `release` の承認として記録し、サイトはその記録（誰が・いつ・どの版）を API から読んで描画する。

---

## 2. ページ

| ID | ページ | パス | 中身 |
|---|---|---|---|
| **V01** | 概要 | `/mc-compose/` | リリース条件 DoD-1〜13 の現状、最近変わったこと、各リポジトリの CI（DoD-6）、公開 URL の煙テスト（DoD-8）、受け入れの記録（DoD-9） |
| **V02** | 導線 | `/mc-compose/journeys/` | UX#1〜12、主導線 J1〜J16、40 の 54 行と追加分。段階ごとの値・目標・動画・画像 |
| **V03** | 画面 | `/mc-compose/screens/` | S01〜S34 の全状態 × ja/en × 1280×720 / 844×390 の撮影。基準との差分、a11y、文字のあふれ、内部 ID、要素数 |
| **V04** | 性能 | `/mc-compose/perf/` | R1〜R6、P01〜P17、C01〜C09 の現状と推移（80 §12.2 をこのページに統合） |
| **V05** | 規則と内容 | `/mc-compose/parity/` | 台帳 98 行（DoD-1 の対象は 94 行）、登録数と ID の照合（DoD-2）、検証カタログ S01〜S17（DoD-3） |
| **V06** | 音 | `/mc-compose/audio/` | FR-A01〜A05、BGM 8 場面、出典とライセンス、録音の解析（DoD-10） |
| **V07** | 進行 | `/mc-compose/progression/` | 1 万シードと 20 回のボットの結果を進行目標と比べる（DoD-12） |

全ページ共通:
- 上部に帯: 「ツミキの大地 — 現状」・ページの切り替え（V01〜V07）・**「{時刻} 時点 · main {sha7} · 公開中 v{version}」**・「ゲームを開く」（公開 URL へのリンク）。
- 結果には必ず「**いつ・どの版で・どのテストが**確かめたか」を付ける（テストのファイルと行への GitHub のリンク）。
- 判定の表示は 5 種類だけ（§4.2）。色だけに頼らず、記号と文字を併記する。

---

## 3. データ — `status/v1`

各リポジトリの CI は、ジョブの最後に次の JSON と証拠ファイルを、そのリポジトリの rolling prerelease `status-v1` の添付ファイル `{workflow}.json` として公開する（D-09）。mc-compose の集約はこれを匿名で取得する。Pages に置くと配信のたびにサイト全体が置き換わって JSON が消えるため、Pages は使わない。他のリポジトリの artifact は token 無しでは取れないため使わない（I-47）。スキーマは変えない。

```ts
// mc-compose: scripts/status/schema.ts（Effect Schema で検証する）
type StatusRun = {
  readonly schema: 'status/v1'
  readonly repo: string                        // 'nerima-games/mc-host-web'
  readonly workflow: string                    // 'nightly' | 'ci' | 'release' | 'deploy'
  readonly runId: number
  readonly runUrl: string
  readonly commit: string
  readonly version: string                     // package.json の版
  readonly startedAt: string                   // ISO 8601
  readonly finishedAt: string
  readonly environment: {
    readonly tier: 'T0' | 'CI' | 'live'        // 80 §2、live は公開 URL
    readonly browser: string
    readonly renderer?: string
  }
  readonly stateChangingQaCommands: number     // 0 でない結果は DoD-4 に数えない
  readonly checks: ReadonlyArray<Check>
}

type Check = {
  readonly id: string        // 'ux/5', 'journey/J7', 'feature/G2', 'screen/S09/recipeBook/ja/1280',
                             // 'ledger/perf/fr-2.2', 'perf/R1', 'compose/C02', 'audio/bgm/night', 'progression/first-iron'
  readonly title: string     // 日本語。サイトにそのまま出す
  readonly group: 'ux' | 'journey' | 'feature' | 'screen' | 'ledger' | 'content' | 'catalog'
                | 'perf' | 'compose' | 'audio' | 'progression' | 'ci' | 'live'
  readonly owner: string     // 所有パッケージ（'mx-ui' など）
  readonly verdict: 'pass' | 'fail' | 'missing' | 'unmeasurable'
  readonly value?: number | string
  readonly threshold?: string                  // '≤ 500 ms' のように表示する文
  readonly unit?: string
  readonly reason?: string                     // fail・missing・unmeasurable のときの理由（日本語・1 文）
  readonly steps?: ReadonlyArray<{             // 導線の段階
    readonly id: string; readonly title: string
    readonly atMs: number; readonly durationMs: number
    readonly targetMs?: number; readonly verdict: 'pass' | 'fail'
  }>
  readonly evidence: ReadonlyArray<{
    readonly kind: 'video' | 'image' | 'imageDiff' | 'audio' | 'json' | 'log' | 'trace'
    readonly path: string                      // 成果物の中の相対パス
    readonly atMs?: number                     // 動画・音のどこから見るか
    readonly caption?: string
  }>
  readonly testRef: { readonly file: string; readonly line?: number }
  readonly measuredAt: string
}
```

- `verdict` の意味: `pass` 合格 / `fail` 不合格 / `missing` まだ作られていない（実装・テストが無い）/ `unmeasurable` この環境では測れない（理由を必ず書く）。
- 値の書き方は C1 の JSON の規則（null・真偽・有限数・文字列・密な配列・素のオブジェクト）。
- **ID は安定させる**（推移を描くため）。ID の一覧と DoD への対応は compose の `scripts/status/registry.ts` に置き、登録に無い ID が来たらサイトの「未登録の結果」欄に出す（落とさない）。

### 3.1 誰が何を出すか

| リポジトリ | ジョブ | 出す check |
|---|---|---|
| mc-host-web | ci（PR・main） | 通常行の `ledger/*`、`ux/*`（速いもの）、`screen/*`、`audit/*`（status-4）。`live/*` は出さない |
| mc-host-web | nightly | `ux/*`、`journey/*`（区間版）、`feature/*`、`perf/P*`、`audio/recording/*`、`catalog/*` |
| mc-host-web | release | `journey/full`（DoD-4 の通し）、全部の再実行 |
| mc-host-web | t0（手動の添付） | `perf/R1〜R6`（操作者の Mac の Metal。R5・R6 は夜間の 2 時間の測定） |
| mc-host-web | deploy | `live/*`（煙テスト・P17） |
| 各パッケージ | ci | I-41 の担当行の `ledger/*`、`content/*`（mc-kernel の登録数） |
| mc-render | ci | 上に加えて `content/texture-tiles` |
| mc-audio | ci | `audio/bgm/*`・`audio/event/*`・`audio/license/*` |
| mx-gameplay | progression（手動の添付） | `progression/*`（1 万シードと 20 回のボット） |
| mc-compose | ci・nightly | `compose/C01〜C09`、`ci/*`（全リポジトリの最新 CI と共通の適合 action の結果を API で読む。DoD-6） |
| mc-server、mc-noise、mc-dev-meta | なし | `status/v1` のファイルは出さない。DoD-6 の `ci/*` だけが、集約の API 読み取りで載る（D-11） |

結果の持ち主は `scripts/status/registry.ts` の `PUBLISHER_RULES` が強制する。通常行の `ledger/*` は mc-host-web の ci、I-41 の 6 行は担当リポジトリの ci が出す。`performance/test-suite-count` の担当は mc-compose で、収集処理は L2-CI で実装する。`catalog/*` は mc-host-web の nightly、`audit/*` は mc-host-web の ci、`perf/R1〜R6` は mc-host-web の t0 だけ、`content/texture-tiles` は mc-render の ci だけが出せる。許可されていない出し手の結果は無視し、DoD のカードに表示する。`content/texture-tiles` 以外の `content/*` は、どの取得元からでも受け付ける。

### 3.2 結果を出す共通の action（`status-publish`）

各リポジトリは、mc-compose の composite action `.github/actions/status-publish` をジョブの最後の step で呼ぶ。action は `checks` を `status/v1` の run に包み、呼び出したリポジトリの rolling prerelease `status-v1` に `{workflow}.json` として添付する（同名の添付は上書き）。release が無ければ prerelease として作る。

呼び出し側が用意するもの:

- ジョブの `permissions` に `contents: write`。
- リポジトリの checkout。版を `package.json` から読む。
- `checks-file`: そのジョブが測った `Check`（§3）の配列を書いた JSON ファイル。各 `id` は `registry.ts` に登録した ID にする。

```yaml
# ワークフローの最上位。main の同じワークフローの run が並ばないようにする。cancel-in-progress は pull request の古い run の取り消しにだけ使う
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

# ジョブの最後の step
- uses: nerima-games/mc-compose/.github/actions/status-publish@<commit sha>
  with:
    workflow: ci
    checks-file: status-checks.json
```

| 入力 | 必須 | 既定 | 意味 |
|---|---|---|---|
| `workflow` | はい | | `status/v1` の `workflow`。添付ファイル名 `{workflow}.json` にもなる。`^[a-z0-9][a-z0-9-]*$`。registry の取得元（§3.1 の「ジョブ」）と同じ名前にする |
| `checks-file` | はい | | `Check` の配列の JSON のパス |
| `version` | いいえ | `package.json` の `version` | 測った版 |
| `tier` | いいえ | `CI` | `T0`・`CI`・`live` |
| `browser` | いいえ | `none` | ブラウザを使わないリポジトリは既定のまま（スキーマは空文字を許さない） |
| `started-at` | いいえ | step の実行時刻 | 測り始めた時刻（ISO 8601） |
| `state-changing-qa-commands` | いいえ | `0` | 状態を変えた QA コマンドの数（0 でないと DoD-4 に数えない） |
| `token` | いいえ | `github.token` | 呼び出したリポジトリの release を書ける token |

出力は `asset-url`（添付の匿名のダウンロード URL）。main 以外の ref では何も出さず、`asset-url` は空になる。公開の直前に、その run の `GITHUB_SHA` が今の main の先頭と一致するかを確かめ、一致しなければ（遅い run の間に main が進んだとき）これも何も出さない。集約は main の先頭と結果を比べるため、PR の結果や古い run の結果が、新しい結果を上書きしてはならない。確認と添付の間の隙間と、`--clobber` が失敗して古い添付が消える場合は、次の push か毎日の schedule の実行で回復する。

action が埋める値は、`repo`（`GITHUB_REPOSITORY`）、`runId`、`runUrl`、`commit`（`GITHUB_SHA`）、`finishedAt`（step の実行時刻）。`checks` の中身は呼び出し側の責任で、action は配列であることしか確かめない。スキーマの検証は集約が行い、合わないファイルは「読めなかった結果」欄に出る。

**結果のファイル名の規則**: `{workflow}.json`、取得元は `https://github.com/nerima-games/{repo}/releases/download/status-v1/{workflow}.json`。registry の `SOURCES` がこの URL を持ち、`registry.test.ts` が規則との一致を確かめる。手作業の添付は例外で、mc-host-web の T0 は prerelease `status-t0` の `status-v1.json`（計画 §9.3）、mx-gameplay の progression は prerelease `status-progression` の `status-v1.json` とする。

結果が古くならないよう、結果を出すジョブには main の push に加えて毎日の `schedule` を付ける。main が動かないリポジトリでも、`commit` が main と一致したまま測った時刻が更新される（§4.2 の 48 時間）。

---

## 4. 集めて描く仕組み（mc-compose）

### 4.1 ワークフロー `status-site.yml`

| 項目 | 内容 |
|---|---|
| 起動 | 毎日 04:00（JST。cron `0 19 * * *`）、main への push、手動。各リポジトリのジョブの終わりに `repository_dispatch`（`status-updated`）で起こす経路は、他のリポジトリから mc-compose に書き込む token が要るため、まだ無い |
| 権限 | `pages: write`・`id-token: write`。個人の token は使わない。結果は公開された `latest.json` か release の添付を匿名で取得する（レート制限のため `GITHUB_TOKEN` を任意で使うことはある）。組織の fine-grained token で他のリポジトリの結果を読むことはしない（I-47） |
| ① 取得 | `scripts/status/registry.ts` に載せたリポジトリとワークフローについて、**最後に公開された**結果を、各リポジトリの rolling prerelease `status-v1` の添付 `{workflow}.json` から匿名で取得（§3.2）。取れなければその repo の check を `missing`（理由「{repo} の {workflow} の結果を取得できませんでした」） |
| ② 検証 | `status/v1` のスキーマで検証。合わないファイルは捨てずに「読めなかった結果」欄に出す |
| ③ 判定 | `scripts/status/dod-rules.ts` で DoD-1〜13 を check から計算（§4.3） |
| ④ 履歴 | 判定と数値だけを `status-history` ブランチの `history/{yyyy-mm-dd}T{hh}.json` に追記（証拠ファイルは入れない）。推移はここから描く |
| ⑤ 描画 | `pnpm status:build` が静的な HTML を作る（§7）。証拠は main の最新と、最新のリリースの 2 回分だけ置く |
| ⑥ 検査 | サイト全体 ≤ 400 MB（GitHub Pages の上限 1 GB に余裕）。超えたら古い動画から外し「証拠は大きすぎるため外しました（run へのリンク）」に置き換える |
| ⑦ 配信 | `actions/upload-pages-artifact` → `actions/deploy-pages` |

### 4.2 判定の表示（5 種類）

| 表示 | 記号 | 色トークン | いつ |
|---|---|---|---|
| 合格 | ✓ | 緑 | `pass` で、新しい |
| 不合格 | ✕ | 赤 | `fail` |
| 未実装 | ― | 灰 | `missing` |
| 測れない | ? | 灰（点線の枠） | `unmeasurable`。理由を必ず添える |
| 古い | ◷ | 橙 | `pass` だが**48 時間より前**か、**今の main・公開中の版と違う版**で測ったもの。値は出すが合格に数えない。`ci/*` だけは時間で古くならず、CI の run の `head_sha` が main の sha と違うときに古い（§4.3） |

### 4.3 DoD の計算（`dod-rules.ts`）

| DoD | 合格の条件（check から計算） | 主な check |
|---|---|---|
| DoD-1 | 対象 94 行を 1 行ずつ数える。通常行は host の `ledger/*` と対応する全 package の `ci/<repo>/main` が現在の `pass` のとき合格。I-41 の 6 行は担当の `ledger/*` が現在の `pass` のとき合格。欠損や古い結果は合格に数えない | `ledger/*`、`ci/*` |
| DoD-2 | `content/*`（登録数と ID の照合）がすべて `pass` | `content/*` |
| DoD-3 | `catalog/S01〜S17` に `missing` 0、重大・中の不合格 0 | `catalog/*` |
| DoD-4 | `journey/full` が `pass`、その run の `stateChangingQaCommands` = 0、動画がある | `journey/full` |
| DoD-5 | `perf/R1〜R5` が `pass` | `perf/R*` |
| DoD-6 | `ci/*` に不合格 0、共通 action の欠け 0。各リポジトリの最新の完了した main の CI の run について、その `head_sha` がそのリポジトリの main の sha と一致するものだけを合格に数える。一致しなければ「古い」、run を読めなければ「未実装」、main の sha を読めなければ「古い」。経過時間では古くしない（D-10） | `ci/*` |
| DoD-7 | `perf/R6`（2 時間のエラー・クラッシュ・壊れた保存 0）が `pass` | `perf/R6` |
| DoD-8 | `live/smoke` が `pass`（今の公開中の版で） | `live/*` |
| DoD-9 | オーケストレータが受け入れの条件（上の 5 つ）を満たすと判断し、Environment `release` の承認を記録した。mc-host-web の Environment `release` を読み、無ければ「未実装」。deployment の commit の `package.json` の版が決定の対象の版、main の `package.json` の版が候補の版。決定した人と状態は deployment を持つ run の approvals API から読み、時刻は deployment の最新の status の時刻。同じ候補版の deployment のどれか 1 つにでも却下があれば不合格、却下が無く承認があれば合格、どちらも無ければ「未実装」。決定の時刻では順序を付けない（deployment の status は決定のあとにも足されるため）。却下のあとに承認し直すときは、新しい候補版で通す。deployment は新しい順に 100 件を 1 ページだけ読み、100 件に達したら（続きに却下があり得るので）読み取りの失敗とする。run を特定できない deployment（status が無い、`log_url` が run の URL でない）も、却下を見落とさないよう読み取りの失敗とする。読み取りに失敗したら承認とは見なさず「未実装」とし、失敗した API と HTTP status を理由に出す（環境が無いときの文言とは分ける）（`scripts/status/acceptance.ts`） | GitHub の deployments API・Actions の approvals API |
| DoD-10 | `audio/*` がすべて `pass` | `audio/*` |
| DoD-11 | `ux/1〜12` がすべて `pass` | `ux/*` |
| DoD-12 | `progression/*` がすべて `pass` | `progression/*` |
| DoD-13 | `screen/*` の基準比較がすべて `pass`、計画 v2 §4 の高評価の項目の check がすべて `pass` | `screen/*`、`audit/*` |

- どれか 1 つでも `古い` が混ざった DoD は、合格でも「古い」と表示する（合格に数えない）。

---

## 5. 各ページの中身と文言

サイトは日本語のみ。下の文言はこのまま使う（`{}` は差し込み）。

### 5.1 V01 概要

| 区画 | 中身 | 文言 |
|---|---|---|
| 結論の帯 | DoD の合格数。全部合格なら緑、1 つでも不合格なら赤、それ以外は橙 | 「リリース条件 13 のうち {n} を満たしています」／全部なら「リリース条件をすべて満たしています（v{version}）」 |
| 帯の 2 行目 | 不合格と古いの数 | 「不合格 {f} · 古い {s} · 未実装 {m}」 |
| DoD の格子（13 枚） | 各カード: 判定の記号・DoD 番号・短い名前・代表の値・「詳しく →」（該当ページ） | 名前: DoD-1「対象の台帳 94 行」、DoD-2「登録数と ID」、DoD-3「検証カタログ」、DoD-4「エンドまで通しで遊ぶ」、DoD-5「性能」、DoD-6「全リポジトリの CI」、DoD-7「2 時間」、DoD-8「公開 URL で遊べる」、DoD-9「受け入れ」、DoD-10「音」、DoD-11「UX 12 シナリオ」、DoD-12「進行の目標」、DoD-13「見た目と手触り」 |
| 最近変わったこと | 前回の集約と比べて判定が変わった check（最大 20 件。新しく不合格を先に） | 「不合格になった: {title}」「合格になった: {title}」「古くなった: {title}」「不合格のまま: {title}」（左に判定の記号、右に所有パッケージ） |
| リポジトリの CI | 各リポジトリの main の最新 run（判定・時刻・リンク）、共通 action の結果 | 列: 「リポジトリ / 最新の main / 共通の検査 / 時刻」 |
| 公開 | 公開中の版、煙テスト、S01 までの時間（光回線相当・モバイル相当） | 「公開中 v{version} · 煙テスト {verdict} · タイトルまで {a} 秒 / {b} 秒」 |
| 受け入れ | 承認の記録 | 「v{version} を {name} が {date} に承認」／無ければ「まだ承認されていません（オーケストレータが条件を確かめ、GitHub の Environment `release` で承認します）」 |
| 読めなかった結果 | スキーマに合わない・未登録の ID | 「読めなかった結果 {n} 件」（折りたたみ） |

### 5.2 V02 導線

左に一覧、右に詳細の 2 列（幅 900 px 未満では一覧 → 詳細の 1 列）。

| 区画 | 中身 |
|---|---|
| 一覧の切り替え | 「UX 12」「主導線 J1〜J16」「機能別（40 §3）」「抜けていた導線（G1〜G17）」 |
| 絞り込み | 判定（すべて / 不合格だけ / 古いだけ）、所有パッケージ |
| 一覧の行 | 判定の記号・ID・名前・値（例「412 ms / ≤ 500 ms」）・最終確認の時刻 |
| 詳細の見出し | ID・名前・判定・値としきい値・「{workflow} · {version} · {sha7} · {measuredAt}」・テストへのリンク「テストを見る（{file}:{line}）」 |
| 段階の時間軸 | `steps` を横棒で並べる。目標を超えた段階は赤。段階を押すと動画がその時刻から再生 |
| 動画 | Playwright の録画（WebM）。字幕トラックに段階名を入れる。音つき |
| 画像 | その導線の要所のスクリーンショット（段階の終わりごと） |
| 値 | 観測した値の表（例: 満腹度 6 → 14、遅延 0 フレーム） |
| 理由 | 不合格・測れないときの `reason`。直前の合格との差（「前回の合格: {date} · v{version}」） |
| 初心者の運転手（UX#5） | 経過時間に加え「迷った回数 {n}」と、迷った目標の文（どの文言で迷ったか） |

### 5.3 V03 画面

| 区画 | 中身 |
|---|---|
| 絞り込み | 画面（S01〜S34）、言語（ja / en）、大きさ（1280×720 / 844×390）、判定、「基準と違うものだけ」 |
| 格子 | 縮小画像の格子（1 行 4 枚）。画像の下に「S09 作業台 · recipeBook · ja · 1280」と判定の記号 |
| 詳細 | 3 つの切り替え「今 / 基準 / 差分」と、左右にずらして比べるつまみ。差分の画素の割合 |
| 検査の結果 | a11y（axe の違反と要素）、文字のあふれ（要素の一覧）、内部 ID（見つかった文字列）、要素数（HUD ≤ 150・作業 UI ≤ 600）、模擬色覚（1〜3 型の切り替えと色差） |
| 撮った条件 | 版・ブラウザ・状態の作り方（例「F04 のワールドを開いて作業台を右クリック」） |

**基準画像（DoD-13）**:
- 基準は mc-host-web の `e2e/screens/__baseline__/` に置く。画素の差が 0.1% を超えたら不合格（字形の揺れを吸収するため 1 画素のにじみは許す）。
- 見た目を意図して変えた PR は、基準画像の更新を同じ PR に含める（PR のレビューが見た目の承認になる。新しい人の導線は作らない）。
- 状態の数（S01〜S34 の状態の合計）× 2 言語 × 2 大きさ。一覧は `e2e/screens/catalog.ts`。キャンバスの各ボードの Tweaks（状態）と同じ名前にする。

### 5.4 V04 性能

80 §12.2 の内容をこのページに置く（「ゲーム」「この repo（compose）」の切り替え、R1〜R6 の表、推移、回帰、台帳 27 行、測れなかったもの）。加えて「公開」欄（P17）。

### 5.5 V05 規則と内容

| 区画 | 中身 |
|---|---|
| 台帳 98 行 | 行 ID・名前・所有・状態（implemented / partial / missing）・パッケージのテスト・host の E2E・最終確認。範囲外の行（拡張・fr-4.5・fr-4.6）は灰で区別 |
| 登録数 | ブロック・アイテム・レシピ・効果つきエンチャント・敵・バイオーム・テクスチャのタイル: 「今 {n} / 参照 {m}」と ID の差（足りない ID の一覧） |
| 検証カタログ | S01〜S17 の判定と、不合格の重大度 |

### 5.6 V06 音

| 区画 | 中身 |
|---|---|
| BGM 8 場面（FR-A01） | 昼・夜・洞窟・水中・ネザー・エンド・クリエイティブ・タイトル。各行: 曲名・長さ・楽器の数・出典・ライセンス・再生ボタン（`<audio controls>`）・判定 |
| 曲の検査（FR-A02） | 長さ ≥ 60 秒、楽器 ≥ 2（曲の納品時のパート表）、**繰り返しの周期 ≥ 16 秒**（クロマの自己相関の最初の山）、音高の種類のエントロピー ≥ 2.0 bit |
| 効果音・環境音（FR-A03） | 全イベントが音のファイルで鳴る（`OscillatorNode` の数 = 0。読み込み失敗時の代わりだけ例外） |
| 出典（FR-A04） | 全ファイルの出典・作者・ライセンス・確認日。未確認 0 |
| 対応（FR-A05） | イベント → ファイルの表。録音から取り出したイベントの指紋と一致した割合 |
| 30 分の録音 | 主導線の区間版を 30 分録音。音量（LUFS）の推移、クリップ 0、無音の区間、場面の切り替えでの曲の入れ替わり（時刻）。再生ボタン |

### 5.7 V07 進行

進行目標（completion-criteria の表）ごとに、1 万シードの分布（箱ひげ）と目標の線、20 回のボットの値。例:「最初の鉄 中央値 11:40（目標 ≤ 15:00）」「シェルターありの最初の夜の死亡 4.1%（目標 ≤ 10%）」。

---

## 6. 音の自動判定（DoD-10 の聴取の置き換え）

- 録音: mc-host-web の夜間ジョブで、`AudioContext` の出力を `MediaStreamAudioDestinationNode` から WebM（Opus）に録る（ヘッドレスの Chromium は `--autoplay-policy=no-user-gesture-required`）。
- 解析: mc-audio の `scripts/analyze-audio.ts`（Node。ffmpeg でデコード → クロマ・LUFS・クリップ・無音）。
- 場面の切り替え: 30 分の録音の中で、場面が変わった時刻（観測 `audio.scene`）から 5 秒以内に曲が入れ替わる（フェードの開始）。

---

## 7. 描画の作り

- `pnpm status:build`（mc-compose `scripts/status/build.ts`）が、集めた JSON から**静的な HTML** を作る。表と判定は HTML として出力し、JavaScript が無くても読める。
- JavaScript は小さな 1 ファイルだけ: 絞り込み、動画を段階の時刻へ移す、画像の比較のつまみ、推移のグラフの点を押したときの説明。外部の読み込みなし。
- **ブラウザに何も保存しない**（85 §3。ゲームと同じ origin のため）。絞り込みの状態は URL の `#` に持つ（共有できる）。
- 書体はシステムの書体（`system-ui`・`ui-monospace`）。ゲームの書体は読み込まない（サイトを軽くするため）。
- 明暗は `prefers-color-scheme` に従う。色は 00 §7 のトークンを流用（判定の 5 色は §4.2）。
- 幅 360 px でも横にはみ出さない。表は横に流せる枠に入れる。
- 各ページの初回の転送 ≤ 300 KB（画像・動画は遅れて読む。`loading="lazy"`、動画は `preload="none"`）。

---

## 8. completion-criteria の改訂（この決定に合わせて直した）

| 行 | 改訂前 | 改訂後 |
|---|---|---|
| DoD-4 | Record one real-input playthrough … | 実入力 = Playwright がブラウザに送るキー・マウスの入力。運転手による通しの録画 1 本 |
| DoD-9 | Give the user the human-judgment package | オーケストレータに状況サイトを渡し、Environment `release` の承認で決定を記録 |
| DoD-10 | prepare the listening package for human review / human review pass | 録音の自動解析（§6）。録音は現状サイトで再生できる |
| DoD-11 | Exercise real input with Playwright and complete a human playtest | Playwright の実入力（UX#5 は初心者の運転手） |
| DoD-13 | review screenshots / screenshot judgments passed | 基準画像との比較（§5.3）。基準の更新は PR のレビュー |
| UX 受け入れの前文 | real-input Playwright run and human playtest | real-input Playwright run |
| 検証カタログ S17 | Sensory proxy metrics and preparation of human-review evidence | Sensory proxy metrics, published on the status site |
| 台帳の要約 | 26 implemented / 60 partial | 25 implemented / 61 partial（I-43） |
| DoD-1 | 範囲内の全行に host の E2E がある | `content/item-types`、`content/recipes`、`perf/fr-1.1`、`perf/fr-2.2`、`perf/fr-4.2`、`performance/test-suite-count` の 6 行はパッケージのテストと状況サイトで代える（I-41） |
| D6 | commission BGM | mc-audio 0.7.0 の生成曲 9 曲を使う（I-44） |
| 結果の受け渡し | 他のリポジトリの成果物を組織の token で読む | rolling prerelease `status-v1` の添付を匿名で取得（I-47、D-09） |
| DoD-9（判断の主体） | The judgment remains human（判断は人に残す） | オーケストレータが条件を満たすと判断（I-56） |

---

## 9. PR（60 に追加）

| PR | 所有 | 中身 | 受け入れ |
|---|---|---|---|
| status-1 | mc-compose（scripts のみ） | `status/v1` のスキーマ、ID の登録、DoD の計算規則と単体テスト | 偽の結果で DoD-1〜13 が期待どおりに計算される |
| status-2 | mc-compose | 集約（取得・検証・履歴）と `status:build`、ワークフロー、Pages 配信 | 空の結果でも全ページが「未取得」で描ける |
| status-3 | mc-host-web | 全 E2E の結果を `status/v1` で書き出す、動画と段階の時刻、`repository_dispatch` | V02 に UX#1〜12 が出る |
| status-4 | mc-host-web | 撮影ジョブ（全画面 × 状態 × 言語 × 大きさ）、基準画像、a11y・あふれ・内部 ID・模擬色覚 | V03 に全画面が出る |
| status-5 | mc-host-web | 初心者の運転手（50 §2.1）、通しの運転手（50 §3） | UX#5・DoD-4 の check が出る |
| status-6 | mc-audio | 録音の解析、BGM の検査、出典の表 | V06 |
| status-7 | 各パッケージ | 台帳行・登録数・進行の結果を `status/v1` で出す | V05・V07 |
| status-8 | mc-compose（文書） | completion-criteria の改訂（§8）、85 の GP5・GP6 の差し替え | — |

順番: status-1 → status-2（空でも描けるサイトを先に公開）→ status-3 → status-4 → その他。W-F（検証）を置き換える。最初の段階（PH1）では status-1 と status-2 の第 1 段（集約と V01）までを作り、V02〜V07 は後の段階（PH4）で作る（I-67）。status-8 はこの doc-0（completion-criteria の改訂と 85 の差し替え）。
