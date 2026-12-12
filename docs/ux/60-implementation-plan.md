# 60 実装計画 — パッケージ別の作業と順序

各 PR は「1 つの所有者・1 つの責務・テスト付き」。compose にはコードを足さない（PRIME DIRECTIVE）。
PR の説明には、対応する画面 ID（S01 など）と、この仕様の節を書く。

## 0. 決めたこと（未決事項は 0 件）

| # | 決めること | 選択肢 | 決まるまでの扱い |
|---|---|---|---|
| Q1 | ゲーム名 | **ツミキの大地 / Tsumiki Lands（決定）** | 70 §Q1 |
| Q2 | エンディングの文章 | **書き下ろしを確定（決定）** | 70 §Q2 |
| Q3 | BGM（D6。I-44 で訂正） | **mc-audio 0.7.0 が同梱する生成曲 9 曲を 8 場面に割り当てる（DoD-10。外部への発注はしない）** | 70 §Q3、I-44 |
| Q4 | ボーナスチェスト | **作る（決定）** | 70 §Q4 |
| Q5 | ゲームパッドの範囲 | **割り当て変更まで（決定）** | 70 §Q5 |
| Q6 | タッチの範囲（参照外の拡張） | **作業 UI まで（決定）** | 70 §Q6 |
| Q7 | 書体の同梱 | **同梱（決定）** | 70 §Q7 |
| Q8 | 新しい版の配信（Service Worker） | **使わない（決定）** | 70 §Q8 |
| Q9 | 目標（goal-tracker）の 2 つ目以降の内容 | **竜まで 11 目標（決定）** | 70 §Q9 |
| X1〜X12, Q1〜Q9 | **決定済み: すべて実施**（2026-11-14） | [70-scope-decisions.md](./70-scope-decisions.md) | — |
| 検証の方針 | **人が操作して確かめる導線は作らない。すべてシステムが確かめ、現状サイトに描画する（決定）** | [50](./50-verification.md)、[55](./55-status-site.md) | — |
| GP1〜GP8 | **決定済み**（GitHub Pages で公開） | [85 §1](./85-github-pages.md#1-決めたこと) | — |
| PQ1〜PQ6 | **決定済み**（性能） | [80 §10](./80-performance.md#10-決めたこと2026-11-14未決は残さない) | — |
| 文言 | **全キーを確定**（ja / en） | [90-strings.md](./90-strings.md) | — |

**未決事項は 0 件。** 新しく決めることが出たら、この表に足してから実装する。

### 0.1 計画で決めたこと（D-01〜D-17）

2026-11-22 に計画を作ったときに決めたこと。仕様に無い判断を含む。D-13 と D-17 は、2026-11-23 の I-56 と I-06 で置き換えた内容にしてある。

| # | 決めたこと | 根拠 |
|---|---|---|
| D-01 | **書き込み権限**: push、PR 作成、CI が緑になった PR のマージ、`chore(release)` PR のマージ（公開）まで、すべてオーケストレータが行う | ユーザー回答 |
| D-02 | **範囲**: P0〜P12 のすべてを全自動で進める。外部の準備待ち（計画 §8）の check は `missing` または `unmeasurable` のまま先へ進む | ユーザー回答。55 §4.2 の挙動どおり |
| D-03 | **host の統合**: mc-host-web #17 を先に完成させて main に入れ、仕様の作業はすべてその後に積む | ユーザー回答 |
| D-04 | **既存 API**: 仕様の形に置き換える。0.x の minor を上げて壊す変更として出し、利用する側を同じ段階で直す。DB 名は Pages 未公開なので、移行処理を書かずに改名する | ユーザー回答。Pages の未公開は `gh api repos/nerima-games/{mc-host-web,mc-compose}/pages` が 404 を返したことで確認（verified） |
| D-05 | ui-14〜20 は 7 個の ID に 9 画面がある。割り当ては ui-14 S08、ui-15 S09、ui-16 S10、ui-17 S17、ui-18 S21・S22、ui-19 S23・S24、ui-20 S27 とする | 60 §2 の行は 9 画面を挙げている（verified） |
| D-06 | perf-10 は定義が無いので書き損じとして扱う。性能の PR は perf-1〜perf-9 と doc-2 | 定義があるのは 80 §9 の perf-1〜perf-9 だけで、60 §1 と §2 は perf-10 まで書いていた（verified、grep） |
| D-07 | 現状サイトが結果を集めるリポジトリとワークフローの一覧は `scripts/status/registry.ts` に置く。roster manifest は使わない | 55 §4.1 ①は「roster manifest にある全リポジトリ」と書いている。しかし `test/e2e/roster.ts` に載っているのは stage を登録するリポジトリだけで、mc-host-web、mc-kernel、mc-save、mc-audio が無い（verified、`test/e2e/roster.ts:113-340`） |
| D-08 | pages-4 は mc-host-web が持つ。`STORAGE_NAMESPACE` は host のビルド定数にする。mc-save、mc-sim、mx-ui は名前を呼び出し側から受け取り、直書きが無いことをテストで確かめるだけにする | 3 リポジトリとも名前を直書きしていない。mc-save は `options.databaseName` で受け取る（`src/domain/indexeddb-layout.ts:31`、verified）。直書きは host の `apps/web/platform-adapters.ts:51`（`nerima-games-minecraft`）と `apps/web/multiplayer-client.ts:121-131`（`mc-compose:` で始まるキー）にある（verified） |
| D-09 | status-3 を 3a と 3b に分ける。3a（status/v1 の書き出し、`repository_dispatch`、QA の状態変更回数）は P3 で行う。3b（全 E2E、動画、段階の時刻）は P7 で行う | 計画ストアの判断メモ |
| D-10 | host-8 の「本番の dist に QA のコードを含めない」は P3 に前倒しし、最初の本番配信より前に終える | QA の窓口が条件なしで組み込まれている（`apps/web/main.ts:2944`、`apps/web/qa-surface.ts:2449`、verified）。これを残したまま公開すると GP5 に反する |
| D-11 | g-4（目標 11 個の定義）は P8 から P6 に前倒しする | ui-11 の goal-tracker（P6）がその定義を読むため |
| D-12 | 検証用ワールドは、それを最初に使うテストの PR で作る。P12 では F01〜F16 を揃え、版ごとに作り直すジョブを仕上げる | host-9（P7）が F01・F02・F03・F14 を使う（50 §2、40 §4） |
| D-13 | mc-compose の Pages の配信元と mc-host-web の Pages の配信元はオーケストレータが gh API で設定する。Environment `release` も作り、必須レビュアーにユーザー本人を指定する。承認（DoD-9）の判断は、I-56 によりオーケストレータが行う（利用者が 2026-11-22 に任せた。独立した検証の突き合わせを含む条件で判断する） | 全リポジトリが public で、操作者の権限は ADMIN（`gh repo list` で verified）。I-56 で判断をオーケストレータへ任せた |
| D-14 | `design/` は丸ごと `docs/ux/design/` に置く（png、boards、NOTES.md、README.md、canvas.json） | 他のリポジトリの実装者が boards の `renderVals` から寸法を読むため |
| D-15 | k-1 で登録するのは 6 件（矢、ガラス瓶、盾、金のリンゴ、地図、パワードレール）。治癒と本はすでにある。受け入れは「参照の 112 レシピがすべて登録済み」 | 本は `recipe-vanilla-data.ts:574`、治癒は `brewing-data.ts:81`（verified）。70 §X3 は「PR #91 時点」の数え方 |
| D-16 | g-3 は品目を content ID 表と照らして検査する。`isItemType` では足りない | 70 §X9「品目が content ID 表に無ければ落とす」 |
| D-17 | Effect の版は全リポジトリで 4.0.5 に揃え、dependabot の effect 4.1.x の PR は扱わない。開いている mc-compose #103 は範囲外として触らない。mx-gameplay #92 は I-06 により範囲に入れる（RST 段 1・HW3-b1 の前提） | host の lockfile で effect を 1 版に保つため（計画 §4）。#92 は CI が成功していて、再検収だけが残っている |

### 0.2 計画の決定（I-01〜I-56）

2026-11-22 の計画の決定。仕様に無い判断を含む。I-10〜I-13 は 2026-11-23 の I-63 で置き換えた（使わない）。

| # | 決めたこと | 理由と代償 |
|---|---|---|
| I-01 | オーケストレータは 1 人です。正の順位は次のとおりです。(1) 利用者の発言。(2) 計画の本文。(3) 計画の台帳。(4) 各トラックの計画。(5) 元の仕様 | 6 本の計画が同じリポジトリと公開の順番を取り合うため |
| I-02 | 計画ストア（オーケストレータ用の非公開の置き場所）を正とし、オーケストレータはそこだけを更新します。各リポジトリの worktree に置いた計画の写しは、作成時の記録として残し、更新しません | worktree を消したときに計画まで消えた前例がある。計画ストアは worktree の削除で消えない |
| I-03 | タスク ID には計画 §4 の接頭辞を付けます | R0 や T1 が複数のトラックにあるため |
| I-04 | 権限は計画 §2 のとおりです | 利用者の「よしなに」の指示 |
| I-05 | effect は全リポジトリで 4.0.5 のままにします。4.1.x への移行（MP/X2）は、完成の後の W-EFFECT で行います。dependabot の effect の PR には触りません | host は lockfile で effect を 1 版に保つ方針。代償として mx-multiplayer #74 は開いたまま残る |
| I-06 | mx-gameplay #92 は範囲に入れます（RST 段 1、HW3-b1 の前提）。mc-compose #103 は範囲外です | #92 は CI が成功していて、再検収だけが残っている |
| I-07 | 6 本の元のセッションで別のオーケストレータを起動しません | 作業が二重になるため |
| I-10 | （2026-11-23 に I-63 で置き換え。使わない）mx-ui の画面と土台の実装は、ORC-X0（2 つの仕様の突き合わせ）が終わるまで止めます。優先順位は 3 つです。(1) 製品の水準のこと（ブランド名、文言の辞書の中身、画面の一覧、デザイントークン、DoD）は CMP の `docs/ux` に従います。(2) HEAD で決まっていてテストで固定されている挙動（タイトルの 4 ボタン、ローディングの role、設定の統合、1440 行の状態×イベント表、公開 API の互換）は UI の §18 に従います。ただし CMP の画面仕様が別の観測可能な挙動を求めるときは CMP に従い、壊す変更（MINOR と changeset）として出します。(3) 同じファイルの衝突は I-11〜I-13 で決めます | 2 つの仕様は互いを参照しておらず、同じファイルを別の形に置き換えようとしている。代償として、UI の T2・T3・T26・画面のレーンと、CMP の ui-1〜27 は X0 を待つ |
| I-11 | （2026-11-23 に I-63 で置き換え。使わない）重ね表示の管理は 1 つの実装にまとめます。公開 API の形は CMP 00 §3.2 の表にし、中身は UI の T2 の方式（状態×イベント表で検証する）で作ります。モジュールの名前は X0 で決めます | `modal-stack.ts` と `ui-overlay.ts` の 2 系統を作らないため |
| I-12 | （2026-11-23 に I-63 で置き換え。使わない）文言は CMP の ui-3 の方式にします。`strings.ja-en.json`（722 キー）から locales を作り、`ui-language.ts` を置き換えます。UI のタスクはこの辞書にキーを足します | 722 キーは生成スクリプトで再現できることを S1 が確かめている |
| I-13 | （2026-11-23 に I-63 で置き換え。使わない）トークンと共通部品は CMP の ui-1 で作ります。UI の T3 は、フォーカスリング、フォーカストラップ、`mount-ids.ts`、`layers.ts` に絞ります | 部品を 2 系統持たないため |
| I-14 | 性能の計測値の形は CMP 80 §9（`perf.*`、P01〜P17）に揃えます。UI の C-14〜C-16 と H-host-6 は、その名前空間の項目として作ります | 計測値の名前空間を 1 つにするため |
| I-20 | CMP の P−1（int-1〜5）と RST の段 1 は同じ作業なので、L1 の 1 本にまとめます | 重複を避ける |
| I-21 | 完成の判定は、CMP/doc-0 で改訂した `completion-criteria.md` の DoD-1〜13 だけで行います。RST の計画 v2 は、DoD-13 が求める作業単位の一覧として使います | 2 つの計画は同じ DoD を指している |
| I-22 | host の作業は、CMP/int-5 の後はすべて main に向けます。UI の D-21（統合ブランチに向ける）はこれで置き換えます | 統合ブランチに積み続けると、int-1 の後始末が増える。代償として、UI の H-host-* は G-HOST を待つ |
| I-23 | mc-compose の古い QA API の削除（RST/H13-b）は行いません。host が古い API を使わなくなれば十分です | mc-compose の `src/` を変えないという決まり（`docs/responsibility.md` §0、S1 §7）を守るため |
| I-24 | host の自動保存は mc-sim の自動保存に、再接続の認証は mx-multiplayer の検査（MP/X4）に移します | 規則を 2 か所に持たないため |
| I-25 | host の固定 step は、1 フレームに 1 tick までにします（80 §3.3）。mc-sim の既定値（追いつき 5 tick）は変えず、host の側でその上限を 1 に設定します。mc-sim にこの上限を設定する引数が無ければ足します | 仕様に合わせつつ、mc-server など他の利用者の挙動を変えないため |
| I-26 | 飛行の持ち主は mc-sim です。mc-sim が mc-physics の `creative-flight` を使い、host は入力（ダブルジャンプ）をつなぎます | mc-physics の実装は使われておらず、プレイヤーの tick を進めるのは mc-sim だから |
| I-30 | DoD-1 と DoD-2 の parity の基準は、参照の実装 `takeokunn/ts-minecraft`（commit `1133a55`）です（`docs/ux/40`）。例外は redstone で、利用者が S3 で決めたとおり vanilla に合わせます | 盾の軽減率（参照は ×0.34）などは参照に従う |
| I-31 | 治癒のレシピは、仕様 70 §X6 の材料のものを参照の ID で登録します。vanilla の材料（きらめくスイカ）のレシピも残します | DoD-2 は参照の ID と材料の一致を求める。余分な ID は妨げにならない |
| I-32 | 自動画質の規則（fr-1.2）は 80 §3.4（p90、2 秒、3 回、4 段階）に従います | 新しい製品の仕様のため |
| I-33 | ゲームパッドは、参照のトリガーとバンパーの割り当てと、キーの割り当て直し（Q5）を範囲に入れます | `ux/gamepad` の行を満たすため |
| I-34 | 海の深さ（gap/ocean-depth）の参照値は `takeokunn/ts-minecraft` の `packages/world/domain/terrain/plant-placer.ts` から読みます | 公開リポジトリなので人の作業は要らない |
| I-35 | WG3（宝箱の中身の表と、複数のパーツからなる構造物）は範囲に入れます。参照が複数のチャンクにまたがる構造物は、その形で作ります | DoD-1 の `worldgen/structures` と DoD-13 が求める |
| I-36 | `multiplayer/dedicated-server` と `multiplayer/entity-authority` の 2 行は DoD-1 に入れます | 完了基準が除外するのは wither と人参・ビートルートだけで、それ以上は除外しないと書いている |
| I-37 | 木の種類を増やすこと（RST の X1）は範囲外のままです | 操作者の裁定（計画ストアの release 対象外の項目） |
| I-38 | 範囲外とした項目は、DoD のどれかの行が求めていると分かった時点で範囲に戻します | 完成の判定に効く項目を漏らさないため |
| I-40 | 検証カタログ S01〜S17 の定義は、計画ストアの引き継ぎ資料（completion-plan-v1-carryover）§2 から mc-compose の `docs/execution/verification-catalog.md` に移します（ORC-V0） | 完了基準には 1 行ずつの範囲しかない |
| I-41 | 次の行は host の E2E で観測できないので、パッケージのテストと状況サイトの確認で代えます。対象は `content/item-types`、`content/recipes`、`perf/fr-1.1`、`perf/fr-2.2`、`perf/fr-4.2`、`performance/test-suite-count` です。この判断は CMP/doc-0 で完了基準に書き足します。そのほかの行は、すべて host の E2E を作ります | DoD-1 の文言は全行に host の E2E を求めているが、観測できない行がある |
| I-42 | QA で状態を変える E2E も、DoD-1 の「host の E2E」に数えます。実入力だけが要るのは DoD-4 と DoD-11 です | DoD-1 は QA の使用を禁じていない |
| I-43 | 完了基準の件数のずれ（26/60 と 25/61）と、R-ART-1 より前の D6（BGM の外注）は CMP/doc-0 で直します | 計画ストアの監査 A4 |
| I-44 | BGM は R-ART-1（BGM をリポジトリ内の生成曲にする裁定）に従います。mc-audio 0.7.0 が出荷している生成曲 9 曲を使い、S1 の E2（外部からの納品）は廃止します | mc-audio にすでにあり、MIT のライセンスと生成スクリプトが記録されている |
| I-45 | 1 万シードのシミュレーションと 20 回のボットは、mx-gameplay の `apps/balance-simulation` を拡張して作ります。ボットは UI を通さない headless の実行です（`docs/ux/40` line 267） | mx-gameplay ならゲームの規則と mc-sim の両方を使える。mc-sim は mx-gameplay を import できない |
| I-46 | 計測機 T0 はこのマシンです。DoD-5 と DoD-7 は、1 分平均の負荷が 30 以下のときに、オーケストレータがこのマシンで `perf:serve` を使って測ります。T1（self-hosted runner）は登録せず、T1 の check は `unmeasurable`（理由「T1 の計測機がありません」）のままにします | 80 §2 の T0 の定義に合う。public リポジトリに self-hosted runner を付けると、フォークの PR がこのマシンで動く危険がある（計画ストアの監査 A7）。T1 はどの DoD の合否にも使われていない |
| I-47 | 状況サイトの結果の受け渡しに個人の token を使いません。各リポジトリは `status/v1` の結果を、Pages の `status/v1/latest.json` か、GitHub release の添付ファイルとして公開します。mc-compose の集約は、これを匿名で取得します。T0 の結果は mc-host-web の rolling prerelease `status-t0` に添付します。progression の結果は mx-gameplay の rolling prerelease `status-progression` に手動で添付します。S1 の E1（`STATUS_READ_TOKEN`）は廃止します | 他のリポジトリの artifact は `GITHUB_TOKEN` では取れない（匿名の取得は 401）。release の添付ファイルは匿名で取れる（計画ストアの監査 A7） |
| I-48 | 実入力（本物のポインタロック）は ORC-PL で方式を決めます。第 1 案は、GitHub のホストランナーで xvfb の上に headed の Chromium を動かす方式です。第 2 案は、T0 で headed の Chromium を動かす方式です | headless の Chromium ではポインタロックが動かない（host の `playwright.config.ts:25-27`） |
| I-49 | マージの前に、各 PR を独立したレビューのエージェントに読ませます（2026-11-23 に、計画 §10.4 の戻しにくい変更の PR に限った）。critical と important の指摘を直してからマージします。ruleset に必須の check は足しません | 人のレビューの代わり。ruleset の変更は依頼されていない |
| I-50 | 公開の波は L8（オーケストレータ本人）が管理します。計画 §8 の手順に従い、下の層から順に公開します | PR ごとに公開すると、kernel を変えるたびに 10 を超えるリポジトリを出し直すことになる |
| I-51 | mc-kernel の k-4（キーを snake_case に揃え、保存の版を上げる）は、単独の波 W-K4 で出します。始めるのは PH2 の W1 の直後です（2026-11-23 に前倒しした）。参照の ID の対応表（crosswalk）は同じ変更の中で直します | 保存形式の版上げを単独にして、原因を切り分けやすくするため |
| I-52 | mx-multiplayer の protocol 13（MP/C-P）に、次の変更を同じ版で入れます。付呪台の位置（本棚を数えるため）、接続失敗のタグ（CMP/api-mp）、85 §6 の `Origin` の許可と理由の文言、`sprint` の活動の値 | protocol の版上げを 1 回で済ませるため |
| I-53 | 公開の方法は CMP/pages-2 の方式（`v*` タグで Pages に配信）です。terraform は使いません | 4 リポジトリに terraform のファイルが無い（code search で 0 件） |
| I-54 | 商標は 2026-11-22 に J-PlatPat と USPTO で検索し、区分 9、28、41 に衝突しそうな登録が無いと判断しました（計画ストアの商標の確認の記録）。最初の `v*` タグの直前に、同じ条件でもう 1 回検索します。新しい候補が見つかったら、タグを打たずに利用者に知らせます | 利用者の「今調べて」の指示。検索から公開までに新しい出願が公開されうる |
| I-55 | Pages の公開元は、mx-ui だけ `gh-pages` ブランチ（UI の D-32）で、ほかの 5 つは GitHub Actions です | UI の D-32 は PR ごとのプレビューと履歴のために `gh-pages` を選んだ |
| I-56 | DoD-9 の受け入れの判断はオーケストレータが行います。条件は、状況サイトで DoD-1〜8・10〜13 が合格、独立した検証のエージェントの突き合わせ、未解決の critical/important が無いこと、商標の再確認、公開 URL の煙テストの 5 つです。完了基準の DoD-9 の「判断は人に残す」は、CMP/doc-0 で「利用者が 2026-11-22 にオーケストレータへ任せた」と改めます | 利用者の「これもよしなにやっちゃって」の指示。代償として、受け入れの判断は人の目を通らない。そのため、判断の前に独立した検証のエージェントの突き合わせを必須にしている |

### 0.3 2026-11-23 の変更（I-63、I-67）

2026-11-23 の見直しのうち、この仕様に影響する 2 件。

| # | 決めたこと | 理由と代償 |
|---|---|---|
| I-63 | mx-ui の仕様の正は CMP の `docs/ux` だけにします。I-10〜I-13 と ORC-X0 は使いません。UI の再設計の計画（別の計画文書）は、HEAD にすでにある機能を作り直さないための参照として使います。UI の再設計のタスク（T26a〜f、T2 と T3 のうち CMP の ui-2 と重ならない部分、T46、T47 など）は捨てず、後の段階（PH5）で CMP の `docs/ux` に合わせて行います | 2 つの仕様の突き合わせ（ORC-X0）が mx-ui の実装の全部を止めていた |
| I-67 | 状況サイトを前倒しします。最初の段階（PH1）で CMP/status-1 と CMP/status-2 の第 1 段（集約と、DoD-1〜13 の合否の表の V01）を作り、各段階の終わりにこの表で着地を確かめます。V02〜V07（第 2 段）は後の段階（PH4）で作ります | 不具合を最後の PH7 にまとめず、見つけた段階で直すため。元の S1 の計画も状況サイトを P1 に置いていた |

## 1. 順序

```
W-A 基盤            mx-ui: tokens / 部品 / ui-overlay 状態機械 / 文言の仕組み
                    mc-host-web: ポインタ状態機械 / 起動前検査 / Web Locks / AudioContext 解錠
W-B 入口            S01 S02 S03 S15 S04 S30 S13（2 周目が通るところまで）
W-C 遊べる最小      S05 S06（目標・字幕・命中・日没） S07 S08 S09 S10 S11 S14
W-D 残りの UI       S12 S16 S17 S21 S22 S23 S24 S27 S28 S18 S20 S25 S26
W-E マルチ          S15 の失敗理由 / S19 / S07・S13 のマルチ差分
W-F 検証            55 §9 の status-1〜status-8（現状サイト。第 1 段は status-1 と status-2 の集約・V01）/ Playwright の UX#1〜12（初心者の運転手を含む）/ 撮影ジョブ / 通しの運転手 / 2 周目 / 長時間
W-D2 規則の可視化   S31 S32 S33 / F3 の対象ブロックの状態（G4）/ 字幕の文の網羅（G3）/ 門の待ち（G2）
W-F2 フィクスチャ    検証用ワールド F01〜F14 を作り、版ごとに作り直す（40 §4）
W-G 拡張            S29 タッチ / ゲームパッド
W-P 性能            80 §9 の perf-1〜perf-9・doc-2（perf-1 → perf-2 → perf-7 を W-B と並べて先に。測れる状態にしてから直す）
W-H 公開            85 §9 の pages-1〜pages-6（GitHub Pages。pages-4 → pages-1 → pages-2 → pages-3 を W-B と並べて先に。毎版 DoD-8 を確かめる）
```

W-B が終わった時点で「タイトル → 新しいワールド → ロード → 何もない InGame → 保存して終了 → タイトル → 2 周目」が自動テストで通り、その結果が現状サイト（55）に描画される。ここを最優先にする（plan §3.8 の最大のバグ源）。

## 2. PR の一覧

### mx-ui

| PR | 中身 | 受け入れ |
|---|---|---|
| ui-1 | `tokens.css`、部品（Button, Panel, Slot, ItemIcon, KeyCap, Toggle, Slider, Segmented, Toast, ConfirmDialog, ProgressSteps, Tooltip, ReasonText） | 部品ごとの DOM テスト（役割・名前・無効理由の結び付け）。トークン以外の色が CSS に無いことを検査するテスト |
| ui-2 | `ui-overlay.ts`（00 §3.2 の型・開閉関数・Esc の優先順位） | 表のすべてのセルを列挙するテスト。拒否は `undefined` |
| ui-3 | 文言の仕組み（キー → ja/en、欠けたらテスト失敗、`Intl` の書式） | 全キーの ja/en が揃う。UX#8 の正規表現を全文言に当てて 0 件 |
| ui-4 | S01 `main-menu` 拡張（4 状態） | 10 の S01 テスト |
| ui-5 | S02 `create-world-view` | 同 S02 |
| ui-6 | S03 `world-list-view`（行の 5 状態・削除確認） | 同 S03 |
| ui-7 | S04 `loading-screen` 拡張（段階・単調増加・クリックして開始・遅延の注意） | 同 S04 |
| ui-8 | S13 表示（段階・失敗の 2 種） | 同 S13 |
| ui-9 | S30 表示（4 種） | 同 S30 |
| ui-10 | S05 `onboarding-view` | 20 の S05 |
| ui-11 | S06 `hud-view-model` 拡張＋`goal-tracker`＋日没警告＋命中 | 同 S06 |
| ui-12 | S07 `session-overlays` 拡張（全面クリック・relockFailed・マルチ差分） | 30 の S07 |
| ui-13 | 作業 UI 共通（`PlayerInventoryGrid`、スロット操作のキーボード代替、閉じるときの返却） | 20「作業 UI の共通仕様」 |
| ui-14 | S08 持ち物 | 20 の S08 |
| ui-15 | S09 作業台 | 20 の S09 |
| ui-16 | S10 かまど | 20 の S10 |
| ui-17 | S17 チェスト | 20 の S17 |
| ui-18 | S21・S22 エンチャント・金床 | 20 の S21・S22 |
| ui-19 | S23・S24 醸造・取引 | 20 の S23・S24 |
| ui-20 | S27 クリエイティブ | 20 の S27 |
| ui-21 | S11 死亡 | 30 の S11 |
| ui-22 | S14・S28 トースト／状態 | 20 の S14・S28 |
| ui-23 | S12 設定（6 タブ・キー重複・検索） | 30 の S12 |
| ui-24 | S16・S18・S20・S25・S26 | 各節 |
| ui-25 | S19 チャット・参加者・切断 | 30 の S19 |
| ui-26 | S29 タッチ配置 | 20 の S29 |

### mc-host-web

| PR | 中身 | 受け入れ |
|---|---|---|
| host-1 | ポインタ状態機械（00 §3.4）と `PauseRequested` の配線、`visibilitychange` / `blur` | 状態機械の単体テスト、E2E の UX#4・意図した解除・再ロック失敗 |
| host-2 | 起動前検査（WebGL2・IndexedDB）、致命的エラーの捕捉 → S30 | E2E 起動失敗 |
| host-3 | Web Locks、`storage.persist()`、`estimate()`、`beforeunload` | E2E 別タブ排他 |
| host-4 | AudioContext の解錠（S01 最初の操作・S04 クリックして開始） | 解錠前に音を鳴らさない |
| host-5 | ロード進捗の収集（各所有者 → S04 の段階） | UX#2 の E2E |
| host-6 | 終了処理の実行（`BrowserSession.stop`）→ S13 の段階、終了処理フラグ | 2 周目の E2E |
| host-7 | シミュレーションを進めるかの判定（00 §3.3） | 単体テスト |
| host-8 | QA の状態変更カウント（QaBridge）を各結果の `stateChangingQaCommands` に書く。全 E2E の結果を `status/v1` で出す（55 §3） | 本番 `dist` に QA のコードが含まれないことを検査 |
| host-9 | Playwright: UX#1〜12（#5 は初心者の運転手）＋追加テスト（50 §2.2） | CI で緑。#7 は夜間ジョブ |

### その他のパッケージ（仕様が要求する公開 API）

| パッケージ | 要るもの |
|---|---|
| mc-sim | 目標の進捗イベント・settings service の購読 |
| mx-gameplay | 眠れない理由のタグ（S18）・目標（goal）の段階定義 |
| mc-save | 失敗の種類（S14 の表）・flush の進捗（S13 段階 1）・ワールド索引（S03 の行の情報・終了処理フラグ・サムネイル）・書き出し/読み込み |
| mx-multiplayer | 接続失敗のタグ（S15 の表）・接続品質・再接続の回数 |
| mc-render | `InputAction` の購読（S05 判定）、キー表示用の配列名、ひびの段階、タッチ入力 |
| mc-audio | 字幕イベント（方向付き）・命中音のイベント時刻（QA observe） |
| mc-kernel | 表示名（ja/en）と読み仮名（S27 の検索）、効果名 |

### mc-compose（このリポジトリ）

- **コードの変更なし**。`docs/ux/` を追加し、[../README.md](../README.md) の索引に載せる。
- UI の stage を増やす場合も `ui:` 名前空間で `hud-sync` フェーズに入るので骨格は変えない。roster（`test/e2e/roster.ts`）に新しい stage id を転記する PR は、その stage を登録したパッケージの公開後に行う。

### 現状サイト（55）の PR

[55 §9](./55-status-site.md#9-pr60-に追加) の status-1〜status-8。compose が持つのは集約と描画（`scripts/status/`・`status-site/`）で、`src/` は変えない。最初の段階（PH1）では status-1 と status-2 の第 1 段（集約と V01）までを作り、V02〜V07 は後の段階（PH4）で作る（I-67）。

### 公開（85）の PR

[85 §9](./85-github-pages.md#9-pr60-に追加) の pages-1〜pages-6。配信は mc-host-web が持つ（GP1）。compose は現状サイト（55）と文書だけ。

### 性能（80）の PR

[80 §9](./80-performance.md#9-実装の-pr60-に追加) の perf-1〜perf-9 と doc-2。compose で足すのはテスト・ベンチ・スクリプトだけ（src は変えない）。

### 文言（90）

- 90 の表（と 70 の `ending.*`）から生成した **[strings.ja-en.json](./strings.ja-en.json)**（722 キー）を、mx-ui の `locales/ja.json`・`locales/en.json` の元にする。生成は [tools/strings_from_doc.py](./tools/strings_from_doc.py)（`python3 -I docs/ux/tools/strings_from_doc.py docs/ux/strings.ja-en.json`）。手で JSON を直さず、表を直して作り直す。生成時に ja と en の差し込み名の不一致・多キー行の数の不一致を報告する。
- 90 §26 の検査を mx-ui の単体テストに入れる。

### 決定事項（70）の PR

| PR | 所有 | 中身 | 受け入れ |
|---|---|---|---|
| k-1 | mc-kernel | 未登録 7 レシピ（X3）＋本のレシピ（X11）を登録 | 112 レシピの総当たりで未登録 0 |
| k-2 | mc-kernel | 本棚（X2）、銅 5 種（X4）、スライムボール・粘着ピストン（X5）、望遠鏡のレシピ、表示名・読み仮名 | ID 表の更新、名前表の ja/en |
| k-3 | mc-kernel | 状態効果の ID 表（X10） | 10 効果の登録と表示名 |
| k-4 | mc-kernel + mc-save | キーの統一と旧キーの読み替え（X7）、保存の版を 1 上げる | 全キーが snake_case、F15 が開ける |
| g-1 | mx-gameplay | 動物 7 種の振る舞い（X1） | 出現・繁殖・子ども・落とす物・毛刈りの単体テスト |
| g-2 | mx-gameplay | スライム（X5）、エンチャント台の本棚の数え方（X2） | 分裂・スライムチャンク、本棚 0/8/15 |
| g-3 | mx-gameplay | 取引表の制約（X9） | 範囲外の品目でテストが落ちる |
| g-4 | mx-gameplay | 目標の定義 11 個（Q9） | 観測で段階が進む |
| w-1 | mc-worldgen | 銅の分布（X4）、ボーナスチェスト（Q4）、動物の群れの生成（X1） | 1,000 シード走査 |
| r-1 | mx-redstone | 粘着ピストン（X5） | 押し・引き・引かない物 |
| ui-27 | mx-ui | S34 動物、S12 のゲームパッド節（Q5）、タッチの作業 UI（Q6）、S02 ボーナスチェスト | 各節のテスト |
| doc-1 | mc-compose（文書のみ） | `parity-ledger-plan.md` の拡張注記に銅・スライム・粘着ピストン・ボーナスチェストを追記、`reference-content-ids.md` に Effect IDs と追加 ID | 台帳の数（98）は変えない |

## 3. 既存のテストとの関係

| 既存 | 扱い |
|---|---|
| e2e-triage の DEMOTE 済み（mx-ui に移植済み） | そのまま。この仕様の DOM テストは追加 |
| `main-menu.e2e.ts` の NEEDS-BROWSER 2 本（New World confirm / Options → main menu） | host-9 の UX#1・S12 で置き換え |
| `settings-overlay.e2e.ts` の reload 1 本 | host-9 の S12 で置き換え |
| `hud.e2e.ts` の fps 1 本 | host-9 で継続（F3 の fps と同じ値か） |
| `escape-priority.e2e.ts` | 00 §3.2 の Esc 表に合わせて書き直す |
| accessibility スイープ（mx-ui） | 対象画面を 4 → 全画面に広げる |
