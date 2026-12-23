# 80 性能要件 — 予算・測り方・合否・担当

この文書は、リリースの性能条件 **D7 / DoD-5** を「どの stage が何 ms 使ってよいか」「どの画面・導線が何 ms で反応するか」「どう測って、どこで落とすか」に分解したものである。
Claude Code（または人間）が、ここだけを読んで計測の仕組み・回帰テスト・性能に関わる UI を実装できることを目標にしている。

- **合否の正**: [../execution/completion-criteria.md](../execution/completion-criteria.md) の D7・DoD-5・DoD-7 と、`parity/performance/*`・`perf/fr-*` の 27 行（台帳 72〜98）。この文書はそれを**変えない**。
- **既存の計測**: [../execution/perf-baseline.md](../execution/perf-baseline.md)（M4 Max・SwiftShader・負荷 1 分平均 ≤ 30 の旧手順。T0 の合否は Metal で測る）。27 行中 25 行は「既存の道具では測れない」と記録されている。§5 はその穴を埋める計測の仕様である。
- **出典の書き方**: 各数値の「出典」列に `D7` / `DoD-5` / `UX#n` / 台帳 ID / **新設** を書く。**新設**はこの文書で初めて決めた値で、リリースの合否ではなく回帰の検出に使う（§7.3）。例外は §4.4「保存して終了」の p95 3 s（変更済み 500 チャンク）で、リリースの合否に使う（operator 決定 2026-12-23）。変えるときはこの文書を直す。

> **PRIME DIRECTIVE との関係。** compose の `runFrame` には計測も try/catch も足さない（[../design-notes.md](../design-notes.md)「runFrame に何も足さない」）。
> stage ごとの時間は、**mc-host-web が stage を登録するときに包む**ことで測る（§5.2）。compose から見ればただの stage である。

---

## 1. 合否になる数値（D7 / DoD-5 / DoD-7）

| # | 条件 | 値 | 測る環境 | シナリオ（§6） |
|---|---|---|---|---|
| R1 | 描画距離 5 の fps | **≥ 65** | T0 | P01 |
| R2 | 描画距離 8 の fps | **≥ 41.7** | T0 | P02 |
| R3 | フレーム時間 p99 | **≤ 50 ms** | T0、R1・R2 の計測区間と P05・P10 | P01 P02 P05 P10 |
| R4 | 200 ブロック移動後、周りの見える範囲が描き終わるまで | **≤ 5 s** | T0 | P04 |
| R5 | 2 時間後のメモリ | **≤ 1.5 × 開始時** | T0（Chrome） | P10 |
| R6 | 2 時間連続で、エラー・クラッシュ・壊れた保存 | **0** | T0 / T1 | P10（DoD-7） |

### 1.1 この表を読むときの決まり（実装前に決めておかないと測れない）

1. **fps は「垂直同期を外して」測る。** 60 Hz の画面では `requestAnimationFrame` が 60 回/秒で頭打ちになり、R1（65）は原理的に満たせない。
   T0 の計測は Chrome を `--disable-frame-rate-limit --disable-gpu-vsync` で起動し、**fps = 1000 / 区間内のフレーム間隔の平均（ms）** とする。
   垂直同期のある実機（T1・T2）では、F3 に「表示 fps」（同期後）と「**余力 fps**」（= 1000 / フレームの処理時間の平均）を並べて出す（§5.4）。
2. **フレーム時間 p99** は、計測区間のフレーム間隔（rAF の時刻差、Clock port から読む）を昇順に並べた 99 パーセンタイル。区間は「ロード完了から 10 秒後」以降。ロード中（S04）・次元移動の待ち（S25）・一時停止中は含めない。
3. **描画距離とメッシュ数（決定 PQ1）。** 台帳の計画（parity-ledger-plan 87・88 行）は「描画距離 5 / 225 メッシュ」「描画距離 8 / 289 メッシュ」と書いているが、289 = (2·8+1)² に対し 225 ≠ (2·5+1)² = 121 で数え方が一致しない。
   **このゲームの定義は「描画距離 d = 中心から d チャンク。対象は (2d+1)² 列」**（10 の S04 と同じ。d = 5 → 121 列、d = 8 → 289 列）。合否の R1・R2 は**設定の描画距離**で測る。台帳の 225 は参照実装での観測値として記録だけ残す（doc-1 で parity-ledger-plan に注記）。
   mc-render は `perf.chunks.meshesForDistance(d)` = (2d+1)² を公開し、P01・P02 は計測の最初に「描き終わった列の数 = (2d+1)²」を確かめる。満たさない計測は無効。
4. **「描き終わる」** = 描画距離の内側（チェビシェフ距離 ≤ d）の全チャンクが「メッシュを GPU に送り終えた」か「空と確定した」状態。視錐台の外も含む（振り向いて穴が見えないこと）。
5. **メモリの「開始時」** = ロード完了から 2〜3 分目の JS ヒープの中央値。「2 時間後」= 119〜120 分目の中央値。CI では `--js-flags=--expose-gc --enable-precise-memory-info` で起動し、QA ビルドがサンプルの直前に `gc()` を呼ぶ。人間の 2 時間プレイでは `gc()` を呼べないので、1 分間のサンプルの**最小値**（GC 直後に近い）を使う。
   `performance.memory` は Chrome だけの API。Firefox・Safari では R5 は「測れない」と記録し、§4.6 の GPU バッファ量と実体数で代わりに見る。
6. **5 回測って中央値で判定**（perf-baseline と同じ）。加えて 5 回中の最悪値がしきい値を 10% より大きく外れたら「不安定」として差し戻す。負荷 1 分平均が 30 を超えた回は捨てて測り直す（perf-baseline の手順）。開始前と終了後の `uptime` を生データに残す。

---

## 2. 端末の区分

| 区分 | 何か | 画面 | 使い道 | 既定の描画距離 |
|---|---|---|---|---|
| **T0** | 基準。perf-baseline と同じ: Chrome for Testing・Playwright `chromium-webgl`・Metal・操作者の Mac（Apple M4 Max）・負荷 1 分平均 ≤ 30 | 1280×720 | **R1〜R6 の合否**、夜間の回帰 | 計測ごとに 5 / 8 を指定 |
| **T1** | 内蔵 GPU のノート PC（目安: 4 コア以上・WebGL2 のハードウェア描画） | 1280×720〜1920×1080 | ハードウェア描画での自動計測（GitHub Actions の self-hosted runner。P01・P02・P05・P06 を夜間に） | 8 |
| **T2** | スマートフォン横向き（タッチ。S29） | 844×390（CSS px） | 拡張（参照外）。CI の煙テストのみ | 4 |
| **CI** | 共有ランナー（負荷が不定） | 1280×720 / 390×844 | PR ごとの煙テスト（§7.1）。絶対値の合否には使わない | 5 |

- **T0 の配信のしかた**: 手元の静的サーバ `perf:serve` を GitHub Pages と同じ条件（base `/mc-host-web/`・応答ヘッダなし）で立てて測る。stage ごとの時間と C02 だけは `perf:serve --isolated`（COOP/COEP 付き。時計の精度 5 µs）で測る（[85 §5.2](./85-github-pages.md#52-時計の精度)）。
- **公開 URL**（`https://nerima-games.github.io/mc-host-web/`）での値は P17 として別に記録する（回線を含むため T0 と比べない）。

### 2.1 既定の描画距離の決め方（初回起動時に 1 回）

S12 の「既定は端末性能で 5 か 8」を次の規則にする（mc-host-web の起動前検査 → mc-sim の settings service に初期値として渡す）。

| 条件 | 既定 |
|---|---|
| タッチが主入力（`matchMedia('(pointer: coarse)')`） | 4 |
| WebGL のレンダラ名がソフトウェア描画（`SwiftShader` / `llvmpipe` / `Software` を含む） | 5 |
| `navigator.hardwareConcurrency >= 4` かつ上記以外 | 8 |
| それ以外 | 5 |

- 利用者が S12 で変えたら、以後は利用者の値。**自動で描画距離を変えることはしない**（§3.4）。
- ソフトウェア描画のとき、最初の InGame で 1 回だけトースト「ソフトウェア描画で動いています。重いときは 設定 › 画面 で描画距離を下げてください」（S28 の `info`）。

---

## 3. フレームの予算

### 3.1 1 フレームの配分（メインスレッドの時間）

R1 から 1000/65 = **15.4 ms**、R2 から 1000/41.7 = **24.0 ms** が 1 フレームの上限。これを stage の種類ごとに配る。
**合否は §1 の合計で決まる。** 下の配分は診断用で、超えた stage は F3 で橙になり、現状サイトの V04 に載る。

| 種類 | 主な所有 | 描画距離 5（15.4 ms） | 描画距離 8（24.0 ms） | 備考 |
|---|---|---:|---:|---|
| 入力（キー・マウス・パッド・ポインタ） | mc-render / mc-host-web | 0.3 | 0.3 | マウスの移動量はそのフレームで視点に反映（§4.3） |
| シミュレーション 1 tick（tick があるフレームだけ） | mc-sim / mx-gameplay / mc-physics | 3.5 | 4.0 | 20 tick/s。delta の上限 0.05 s（fr-1.3）なので 1 フレームで最大 1 tick |
| 実体の補間・アニメーション | mc-render | 1.0 | 1.5 | 敵 70・動物 30・落ちている物 200 で測る（P05） |
| チャンクの読み込み・生成結果の取り込み・LRU | mc-worldgen | 1.0 | 1.5 | 生成とメッシュ化はワーカー。ここは結果の受け取りだけ |
| メッシュの GPU 転送 | mc-render | 1.5 | 2.5 | 1 フレームで転送する量を時間で打ち切る（§4.2） |
| 描画（視錐台カリング・draw 発行・後処理） | mc-render | 4.0 | 8.0 | draw call ≤ 見えているチャンク × 2 + 100 |
| `ui:hud-sync` | mx-ui | 0.5 | 0.5 | 値が変わったときだけ書く（00 §6） |
| `ui:overlay-sync`（作業 UI を開いているときだけ） | mx-ui | 1.0 | 1.0 | |
| 音 | mc-audio | 0.3 | 0.3 | 同時発音 ≤ 32 |
| **余白**（GC・合成・ブラウザ） | — | **2.3** | **4.4** | ここを stage が食べたら「予算超過」 |
| 保存の 1 切れ（自動保存のフレームだけ） | mc-save | ≤ 2.0 | ≤ 2.0 | **tick のあるフレームでは走らせない**（余白から使う。§4.5） |

- GPU 時間（fr-0.1 のタイマー。取れないときは「測れない」）は **フレーム上限 × 0.85 以下**を目安にする。SwiftShader（CI の共有ランナー）では GPU の仕事も CPU で走るので、その環境では上の配分とは別に「1 フレームの合計」だけを見る。T0 は Metal なので上の配分で見る。
- stage の ID は roster（`test/e2e/roster.ts`）の名前を使う。上の「種類」は stage を束ねたもので、対応表は mc-host-web の `perf/stage-groups.ts` に置く（§5.2）。

### 3.2 長いタスク

| 条件 | 値 | 出典 |
|---|---|---|
| InGame の定常（P01・P02 の計測区間）での 50 ms を超えるタスク | **0 回** | R3 から導く |
| 移動中（P04・P05） | ≤ 3 回/分、かつ 1 回 ≤ 100 ms | 新設 |
| ロード中（S04）・次元移動の待ち（S25）・保存して終了（S13） | 1 回 ≤ 200 ms（進捗の表示が止まって見えない長さ） | 新設 |

QA ビルドは `PerformanceObserver({ type: 'longtask' })` で数える（Chrome のみ）。他のブラウザは rAF の間隔 > 50 ms で代わりに数える。

### 3.3 フレームが遅れたときの振る舞い

- 1 フレームで進める tick は最大 1（fr-1.3 の delta 上限 0.05 s）。fps が 20 を下回るとゲーム内の時間がゆっくりになる。**追いつこうとして tick をまとめて回さない**（遅いフレームがさらに遅くなる悪循環を避ける）。
- 別タブから戻ったとき: 隠れている間は rAF が止まる。戻った最初のフレームの delta は 0.05 s に切り詰められる。シングルは一時停止のまま（00 §11）。

### 3.4 自動の画質調整（fr-1.2）

フレームが予算を超え続けたら、**見た目を少しずつ落として**予算に戻す。利用者が選んだものは勝手に変えない。

**下げる判定**: 2 秒ごとに直近 2 秒のフレーム時間の p90 を見る。p90 > 上限 × 1.25 が **3 回続いたら** 1 段下げる。下げた直後の 5 秒は判定しない。
**上げる判定**: p90 < 上限 × 0.6 が 30 秒続いたら 1 段戻す。戻すのは 1 分に 1 回まで。下げた理由のある段より上には戻さない（行ったり来たりを防ぐ）。

| 段 | 下げるもの | 担当 | 台帳 |
|---|---|---|---|
| 1 | 後処理（合成パス）を切る | mc-render | fr-4.3 |
| 2 | 水の屈折を切る | mc-render | fr-4.4 |
| 3 | 雲・影・粒子を「減らす」 | mc-render | — |
| 4 | 描画の解像度 100% → 75% | mc-render | — |
| — | **描画距離は自動では下げない** | — | D7 の比較対象を変えないため |

- 段 4 まで下げても 30 秒間 p90 > 上限 × 1.25 なら、1 回だけトースト「描画距離を下げると滑らかになります（設定 › 画面）」。押すと S12 の画面タブを開く。
- 下げたとき・戻したときはトースト（S28 の `info`、5 秒）: 「動きが重いので画質を下げました（設定で戻せます）」。同じ内容は 10 分に 1 回まで。
- S12「画面」に **「自動で画質を調整」**（Toggle、既定オン）を置く。オフ、または画質を「カスタム」にしたら自動調整は止まる。
- 状態は `perf.adaptive` で読める（§5.3）。

---

## 4. 画面と導線ごとの予算

時刻はすべて Clock port から読む（`Date.now()` / `performance.now()` を UI や計測が直接読まない。リポジトリ規約）。「T0 / T1」の 2 値があるものは区分ごとの上限。

### 4.1 起動からワールドまで

> 下の値は手元のサーバ（T0）でのもの。公開 URL での起動時間（回線を含む）と、配信する大きさの上限は [85 §4.5・§5.1](./85-github-pages.md#51-ネットワーク越しの起動) にある。

| 区間 | 始点 → 終点 | T0 | T1 | 出典 | 画面 |
|---|---|---:|---:|---|---|
| 起動前検査 | スクリプト実行開始 → 検査結果 | 300 ms | 150 ms | 新設 | S30 |
| タイトルの最初の表示 | ナビゲーション開始 → S01 の `firstPaint` | 2.0 s | 1.2 s | 新設 | S01 |
| タイトルが押せる | ナビゲーション開始 → 「新しいワールド」が押せる | 3.0 s | 1.5 s | 新設 | S01 |
| ワールド一覧 | S03 を開く → 50 件の行とサムネイルの枠が出る | 300 ms | 150 ms | 新設 | S03 |
| 進捗の初出 | 作成／開くの操作 → S04 の表示 | **500 ms** | **500 ms** | UX#2 | S04 |
| 新しいワールドを遊べるまで | S02「作成」→ `LoadSucceeded` | 10 s | 5 s | 新設 | S04 |
| 保存したワールドを遊べるまで | S03「開く」→ `LoadSucceeded` | 6 s | 3 s | 新設 | S04 |
| 周りが描き終わるまで | `LoadSucceeded` → §1.1-4 の完了 | 5 s | 3 s | R4 に揃える | S06 |

- **`LoadSucceeded` の条件**（10 の S04「最初の地形が描かれた」を具体化）: 最初のチャンクが描かれ、**かつ**プレイヤーのいるチャンクと周り 8 チャンク（3×3）の当たり判定とメッシュがそろったこと。それ未満で InGame にしない（足元が無い・落ちる）。残りは InGame で読み込みながら描く。
- S04 の進捗は**少なくとも 250 ms ごとに**数値か段階が動くこと。1 s 以上止まったら不合格（P13）。10 s 進捗が変わらなければ `loading.slow` を出す（10 の S04 既存）。取り消しは既存の「キャンセルしてタイトルへ」（`QuitToTitleRequested` → S13）。
- 書体: 最初の表示を書体の読み込みで止めない（`font-display: swap`、同梱の書体は `<link rel="preload">`。Q7）。S01 で読む書体の合計 ≤ 600 KB（日本語は使う字だけに絞る）。
- 起動時に読む JS（gzip 後）は版ごとに記録し、前の版より 10% 以上増えたら CI で警告（§7.1）。
- テクスチャの地図帳を実行時に作る場合（D6: 既存の素材を使わない）、作るのは S04 の段階の中で行い（≤ 500 ms、T0）、版をキーにして保存して 2 回目以降は作らない。

### 4.2 プレイ中の反応

| 区間 | 始点 → 終点 | 上限 | 出典 | 画面 |
|---|---|---:|---|---|
| 視点 | マウスの移動 → 画面に反映 | **同じフレーム**（入力を 1 フレームためない） | 新設 | S06 |
| 移動の開始 | キーを押す → 移動が始まる | 1 tick（50 ms） | 新設 | S06 |
| 一時停止 | Esc / ポインタ解除 → Paused | **1 フレーム** | UX#4 | S07 |
| 命中の反応 | `EntityDamaged` → 照準と音 | **100 ms** | UX#11 | S06 S33 |
| ブロックを置く／壊す → 見た目に出る | 確定した tick → そのブロックのメッシュが画面に出る | p95 50 ms・最大 100 ms | 新設（fr-4.1・fr-4.2） | S33 |
| 光の更新（松明を置く） | 置いた tick → 周りの明るさが変わる | 4 フレーム | 新設（fr-3.5） | S33 |
| 作業 UI を開く | E / 右クリック → 最初の表示 | 50 ms（≤ 3 フレーム） | 新設 | S08〜S24 S27 S31 |
| スロットの操作 | クリック → 表示が変わる | 1 フレーム | 新設 | 00 §4.2 |
| クラフトの結果欄 | 格子が変わる → 結果が出る | 1 フレーム | 新設 | S08 S09 |
| ツールチップ | ホバー → 表示 | 300 ms（わざと待つ） | 00 §6 | 全作業 UI |
| クリエイティブの検索 | 1 文字入力 → 候補の更新 | 16 ms（索引は開くときではなく起動時に作る） | 新設 | S27 |
| 設定の反映 | 値を変える → 画面に反映 | 1 フレーム（描画距離だけは読み込みに従う） | 新設 | S12 |
| 保存済み表示 | 設定を変える → 「✓ 保存済み」 | 500 ms | 30 S12 | S12 |
| F3 を開く | F3 → 表示 | 1 フレーム。開いている間の負担 ≤ 0.5 ms/フレーム（文字の更新は 4 回/秒） | 新設 | S20 |

- **置いたブロックが遅れて出るのは手触りを最も損なう。** メッシュ化のワーカーには「編集」と「読み込み」の 2 つの待ち行列を持たせ、編集を常に先に処理する（fr-4.1 の部分メッシュ・fr-4.2 の汚れた範囲）。編集の結果が来るまで、そのチャンクの古いメッシュは消さない（一瞬穴が開くのを防ぐ）。
- 作業 UI のアイコンは開くたびに WebGL で描かない。起動時（S04）に一度だけ地図帳に描いておき、`ItemIcon`（00 §8）はその切り抜きを表示する。

### 4.3 移動とチャンクの読み込み

| 条件 | 値 | 出典 |
|---|---|---|
| 200 ブロック瞬間移動 → 周りが描き終わる | **≤ 5 s**（T0） | R4・`parity/performance/teleport-readiness` |
| 同じく → 自分と周り 8 チャンクの当たり判定がそろう | ≤ 1 s。そろうまでプレイヤーを止める（落ちない） | 新設 |
| 走り続ける（5.6 ブロック/s を 60 s） | 自分から 2 チャンク以内に描かれていないチャンク = **0**、p99 ≤ 50 ms | 新設 |
| 同時に読み込むチャンク | ≤ 4 | `perf/fr-2.2` |
| チャンクの記憶の上限（LRU） | (2d + 5)² チャンク（d = 描画距離）。追い出すのは保存済みのものだけ | `perf/fr-2.1`・新設 |
| 読み込みの順番 | 近い順、同じ距離なら視錐台の中を先 | 新設 |
| メッシュ化のワーカー数 | `min(4, hardwareConcurrency − 1)`、最低 1 | 新設 |
| 遠くのメッシュ | LOD（距離 3 段階。水・液体は常に LOD 0） | `perf/fr-3.1`・`perf/fr-3.2` |
| 視錐台カリングの率 | 記録する（合否なし）。前の版より 10% 悪化したら警告 | `parity/performance/frustum-cull-ratio` |

### 4.4 中断・状態の変化

| 区間 | 始点 → 終点 | T0 | 出典 | 画面 |
|---|---|---:|---|---|
| 次元移動 | 門の待ちが終わる → 移動先で遊べる | 5 s | R4 に揃える | S25 |
| 死亡 → 復活 | 「復活する」→ 遊べる | 2 s（初期スポーンの周りは読み込んだままにする） | 新設 | S11 |
| ベッドで朝まで | 眠り始め → 朝の画面 | 5 s の演出のみ（読み込み待ちを足さない） | 新設 | S18 |
| 保存して終了 | 「保存してタイトルへ」→ S01 | p95 3 s（変更済み 500 チャンク）。10 s を超えたら S13 の失敗表示 | 新設・operator 決定 2026-12-23（リリースの合否に使う） | S13 |
| もう一度ワールドを開く | 2 周目の「開く」→ `LoadSucceeded` | 1 周目 + 20% 以内 | 新設 | S03 S04 |

### 4.5 保存

自動保存は **5 秒ごとに変更のあったチャンクだけ**を書く（`perf/fr-1.4` の「5 秒の間隔」）。

| 条件 | 値 | 出典 |
|---|---|---|
| 1 回の自動保存でメインスレッドを使う時間 | 1 切れ ≤ 2 ms、tick のないフレームに分けて行う | 新設 |
| 自動保存の最中のフレーム | 最大 ≤ 50 ms（R3 を自動保存で破らない） | R3 |
| 直列化・圧縮 | ワーカーで行う。メインスレッドは型付き配列を渡すだけ（コピーしない transfer） | 新設 |
| IndexedDB の書き込み 1 回 | ≤ 200 ms（非同期。フレームは止めない） | 新設（fr-2.3） |
| 未保存のチャンク | 通常 ≤ 5 秒分。F3 に件数（30 S20 既存） | 新設 |
| 失敗の通知 | ≤ 10 s | UX#12 |

> **仕様の変更（この文書で決めた）**: これまで S12「ゲーム」タブに「自動保存の間隔（1・5・10 分）」を置いていたが、台帳の fr-1.4 は 5 秒ごとの保存であり、選べる意味がない（間隔を長くすると閉じたときに失うだけ）。**この設定を削除**し、S07 の「最後の保存」の表示を「自動保存（5 秒ごと）」に改めた（30 の S07・S12、キャンバスの S07・S12 も同じ）。

### 4.6 メモリと長時間

| 条件 | 値 | 出典 |
|---|---|---|
| JS ヒープ（2 時間） | ≤ 1.5 × 開始時 | R5 |
| GPU バッファの合計（mc-render が自分で数える） | ≤ 1.5 × 開始時、かつ「見えているチャンク × 1 チャンクあたりの上限」以下 | 新設 |
| 追い出したチャンクのメッシュ | 次のフレームまでに `dispose`（`renderer.info.memory.geometries` が見えているメッシュ数 ± 5% に戻る） | 新設 |
| ワールドの切り替え 10 回（S13 → S03 → 開く） | ヒープ ≤ 1.2 × 1 回目、WebGL コンテキストは 1 つのまま、イベントリスナーの数が増えない | 新設（2 周目の不具合を防ぐ） |
| 上限のあるもの | 落ちている物 5 分で消える（バニラ）、粒子 ≤ 2,000、字幕 ≤ 8 行、チャットの DOM ≤ 100 行、トースト ≤ 3、録画（QA）≤ 30 分の輪 | 新設 |
| 2 時間のあいだのフレーム | 10 分ごとの区間それぞれで p99 ≤ 50 ms | R3 |

### 4.7 UI（DOM）

00 §6 の上限（HUD ≤ 150 要素・作業 UI ≤ 600 要素・差分更新・transform/opacity だけ）に加えて:

| 規則 | 理由 |
|---|---|
| `ui:hud-sync` では DOM を**書くだけ**。同じ stage でレイアウトを読まない（`offsetWidth` など）。読む必要があれば前のフレームに読んだ値を使う | 強制レイアウトで 1〜5 ms 失う |
| 値が変わらなければ DOM に触らない（単体テストで「同じ値を 2 回渡したら書き込み 0 回」を確かめる） | 00 §6 |
| S27 のアイテム一覧は見えている行だけ DOM にする（9 列 × 見える 5 行 + 前後 1 行） | 600 要素の上限 |
| S19 のチャット、S20 の F3は行数に上限を置く | 長時間で増え続けない |
| フレームごとに新しいオブジェクト・配列・文字列を作らない（HUD・tick・描画の繰り返し部分） | GC の止まりが p99 を押し上げる |
| F3 の文字の更新は 4 回/秒 | 毎フレームの文字組みは重い |
| 一時停止中（シングル）は世界を描き直さない（最後の絵を残して UI だけ描く）。1 フレームの処理 ≤ 2 ms | 発熱・電池 |
| タイトル（S01）の背景を動かすなら 30 fps に抑える | 同上 |

### 4.8 マルチプレイ（新設。mx-multiplayer の値が決まったらそちらに合わせる）

| 条件 | 値 |
|---|---|
| 他の人のブロック編集が見えるまで | 片道の遅延 + 100 ms |
| 他の人の動きの補間 | 100 ms 遅らせて補間（届いた位置の間を滑らかにつなぐ） |
| 1 人あたりの受信（チャンクの転送を除く定常） | ≤ 32 KB/s |
| 主催者のフレーム予算 | 参加者 1 人ごとに ≤ 1.5 ms 増えるまで |
| 接続品質の表示（S19 の参加者一覧） | 往復 < 150 ms 緑、< 400 ms 橙、それ以上 赤 |

---

## 5. 計測の仕組み

### 5.1 時刻

- すべての計測は注入された **Clock port** から時刻を読む（mc-kernel `ClockPort`）。ブラウザでの実装（mc-host-web）が `performance.now()` を包む。
- 計測そのものの負担: 1 フレームあたり ≤ 0.1 ms。毎フレーム新しい配列を作らない（最後の 600 フレームを持つ `Float64Array` の輪）。

### 5.2 stage ごとの時間（fr-0.2）

> **時計の精度**: GitHub Pages では cross-origin isolation が無く、`performance.now()` は Chrome 0.1 ms・Firefox/Safari 約 1 ms 刻みになる。stage ごとの時間は手元の `perf:serve --isolated` で合否を取り、公開 URL で測った値には「精度 ±{res} ms」を付けて記録し、現状サイトに出す（85 §5.2）。

```ts
// mc-host-web: perf/with-stage-timing.ts
// compose に渡す前に、各パッケージの stage を包む。compose の runFrame は何も知らない。
export const withStageTiming = <S extends Stage>(stage: S, sink: StageTimingSink): S
// sink は stage id ごとに Float64Array(600) の輪を持つ。
// QA ビルドだけ performance.mark / measure（User Timing）も出す（本番は割り当てが増えるので出さない）。
```

- 登録の順番と ID は変えない（roster のテストがそのまま通ること）。
- `perf/stage-groups.ts` に §3.1 の「種類」と stage ID の対応を置く。roster に stage が増えたら、ここに無い ID があると単体テストで落ちる。
- GPU 時間（fr-0.1）: `EXT_disjoint_timer_query_webgl2` があれば 1 フレームおきに計測。無い・`GPU_DISJOINT` が立ったら `null`（「測れない」）。

### 5.3 QA の読み取り（`perf` 名前空間。本番ビルドでも読める）

既存の `qa-api-perf` に次のキーをそろえる（すべて読み取り専用）。

| キー | 返すもの |
|---|---|
| `perf.frameStats` | `{ windowFrames, fps, headroomFps, p50Ms, p95Ms, p99Ms, maxMs, overBudgetFrames }`（直近 600 フレーム） |
| `perf.stageTimes` | `{ id, group, avgMs, p95Ms, budgetMs }[]`（60 フレーム平均の上位 8） |
| `perf.longTasks` | `{ count, maxMs, lastAtMs }`（ロード完了から） |
| `perf.gpu` | `{ timerAvailable, gpuMs: number \| null, renderer, software }` |
| `perf.chunks` | `{ renderDistance, meshesForDistance, loaded, meshed, visible, culled, cullRatio, pendingGenerate, pendingMesh, pendingEditMesh, inflightLoads, lruCapacity }` |
| `perf.readiness` | `{ lastMoveAtMs, ringCompleteAtMs: number \| null, nearCompleteAtMs: number \| null }`（§1.1-4 の判定） |
| `perf.renderer` | `{ drawCalls, triangles, geometries, textures, gpuBufferBytes, renderScale }` |
| `perf.memory` | `{ available, startBytes, nowBytes, ratio }`（Chrome 以外は `available: false`） |
| `perf.adaptive` | `{ enabled, step: 0 \| 1 \| 2 \| 3 \| 4, lastChangeAtMs, reason }` |
| `perf.save` | `{ lastDurationMs, maxSliceMs, dirtyChunks, lastSavedAtMs }` |
| `perf.load` | `{ phases: { name, startMs, endMs }[] }`（直近の S04・S25・S13） |
| `perf.entities` | `{ hostile, passive, items, particles }` |

### 5.4 どこに出るか

| 場所 | 何を出すか |
|---|---|
| S06 右上（設定「フレームレートを表示」） | 表示 fps だけ。目標を下回ると橙（遊ぶ人のための機能） |
| S20 F3 | 表示 fps・余力 fps・p99・目標（描画距離ごと）・stage 上位 4・ヒープの比・チャンクの待ち（遊ぶ人のための機能。バニラにもある） |
| **現状サイト V04 性能**（[55 §5.4](./55-status-site.md#54-v04-性能)） | §6 のシナリオと §11 の compose の結果。ゲーム内の性能モニタ（旧 V03）は置かない |

### 5.5 結果の書き出し（`status/v1`）

各シナリオは 55 §3 の `Check` を 1 つ以上出す。ID は `perf/P01`〜`perf/P17`・`perf/R1`〜`perf/R6`・`compose/C01`〜`C09`。`value` に代表の値、`evidence` に次の JSON（`kind: 'json'`）を付ける。

```ts
type PerfEvidence = {
  readonly tier: 'T0' | 'T1' | 'T2' | 'CI' | 'live'
  readonly renderer: string                      // WebGL のレンダラ名
  readonly renderDistance: number
  readonly fps: number; readonly headroomFps: number
  readonly p99Ms: number; readonly maxMs: number
  readonly frameTimesMs: ReadonlyArray<number>   // 計測区間の全フレーム（サイトのグラフ用）
  readonly stageTimes: ReadonlyArray<{ readonly id: string; readonly group: string; readonly avgMs: number; readonly p95Ms: number; readonly budgetMs: number }>
  readonly longTasks: ReadonlyArray<{ readonly atMs: number; readonly ms: number; readonly stage: string }>
  readonly memoryRatio: number | null            // Chrome 以外は null
  readonly adaptiveChanges: ReadonlyArray<{ readonly atMs: number; readonly step: number; readonly reason: string }>
  readonly loads: ReadonlyArray<{ readonly kind: 'new' | 'open' | 'dimension' | 'quit'; readonly phases: ReadonlyArray<{ readonly name: string; readonly ms: number }> }>
  readonly dependencies: ReadonlyArray<{ readonly name: string; readonly version: string }>   // C09
  readonly samples: number                       // 5 回の計測
  readonly discardedForLoad: number              // 負荷が高く捨てた回
}
```

### 5.6 状態を変える計測用コマンド（D15。QA ビルドのフラグ時だけ）

| コマンド | 用途 | 使うシナリオ |
|---|---|---|
| `perf.debug.teleport(dx, dz)` | R4 の瞬間移動 | P04 |
| `perf.debug.setRenderDistance(d)` | R1・R2 の切り替え | P01 P02 |
| `perf.debug.injectStageDelay(id, ms)` | 自動画質調整の確認 | P16 |
| `perf.debug.freezeAdaptive(on)` | 計測中に画質が変わらないようにする | P01 P02 |
| `perf.debug.spawnLoad(preset)` | 実体を決まった数だけ出す | P05 |

**これらを 1 回でも使った記録は DoD-4（実入力の通しプレイ）に使えない**（QaBridge が数えて結果の `stateChangingQaCommands` に書く。50 §6）。性能の合否（DoD-5）は使ってよい。

---

## 6. 計測シナリオ（自動）

固定シード `20260728`（perf-baseline と同じ）。カメラの初期位置 `{x: 8, y: 48, z: 32, yaw: 0, pitch: -0.16}`。描画は 1280×720。各シナリオは 10 s の慣らしの後に計測する。

| ID | 何を | 手順 | 合否 | 段階 | テスト |
|---|---|---|---|---|---|
| P01 | 描画距離 5 の定常 | `setRenderDistance(5)`・`freezeAdaptive(true)` → 20 s で 360° 見回す → 30 s 静止 | fps ≥ 65、p99 ≤ 50、長いタスク 0、メッシュ数 = `meshesForDistance(5)` | 夜間・リリース | `e2e/performance-budget.e2e.ts`（拡張） |
| P02 | 描画距離 8 の定常 | P01 と同じで d = 8 | fps ≥ 41.7、ほか同じ | 夜間・リリース | 同上 |
| P03 | カリングの率 | P01・P02 の区間で `cullRatio` を記録 | 記録のみ（前の版から 10% 悪化で警告） | 夜間 | 同上 |
| P04 | 瞬間移動 | `teleport(200, 0)` を東西南北に 4 回 | 各回 ≤ 5 s、周り 8 チャンク ≤ 1 s、落下 0 | 夜間・リリース | `e2e/teleport-readiness.e2e.ts`（新規） |
| P05 | 走って読み込む | 実入力で 60 s 走る（`spawnLoad('busy')`: 敵 70・動物 30・物 200） | 2 チャンク以内の穴 0、p99 ≤ 50、長いタスク ≤ 3/分 | 夜間 | `e2e/streaming.e2e.ts`（新規） |
| P06 | 編集を続ける | 実入力で 10 s に 20 回 置く・壊す | 見えるまで p95 ≤ 50 ms・最大 ≤ 100 ms、p99 ≤ 50 | 夜間 | `e2e/edit-latency.e2e.ts`（新規） |
| P07 | 爆発 | F-フィクスチャの TNT 10 個に点火 | 最大フレーム ≤ 100 ms、メッシュの反映 ≤ 5 フレーム | 夜間 | 同上 |
| P08 | 作業 UI の開閉 | E・作業台・かまど・チェスト・S27 を 20 回ずつ | 開くまで ≤ 50 ms、DOM ≤ 600、終了後のヒープ増 ≤ 5 MB | CI（要素数）・夜間 | `e2e/ui-open.e2e.ts`（新規） |
| P09 | ワールドの切り替え | 開く → 保存して終了 を 10 回 | ヒープ ≤ 1.2 × 1 回目、WebGL コンテキスト 1、リスナー数が増えない、2 周目の開く ≤ 1 周目 + 20% | 夜間・リリース | `e2e/world-cycle.e2e.ts`（新規） |
| P10 | 2 時間 | 決まった道順を巡るボット（F01〜F14 の場所を回る。実入力の運転手） | R3・R5・R6、10 分ごとの p99 ≤ 50 | 夜間（T0）・リリース | `e2e/soak.e2e.ts`（新規） |
| P11 | 自動保存の引っかかり | 200 チャンクを変更した状態で自動保存を 3 回 | 最大フレーム ≤ 50 ms、1 切れ ≤ 2 ms | 夜間 | `e2e/autosave-hitch.e2e.ts`（新規） |
| P12 | 起動 | キャッシュなし・ありで S01 まで | §4.1 の値 | 夜間・リリース | `e2e/cold-start.e2e.ts`（新規） |
| P13 | ロード | 新しいワールド／保存したワールド | §4.1 の値、進捗が 1 s 以上止まらない | 夜間 | `e2e/loading.e2e.ts`（UX#2 と共用） |
| P14 | 次元移動 | F-フィクスチャのネザー門で往復 | 各 ≤ 5 s | 夜間 | `e2e/dimension.e2e.ts`（新規） |
| P15 | スマホの煙テスト | 390×844 タッチ | 既存の門（8 fps・止まり ≤ 2 s・ヒープ増 ≤ 192 MiB） | CI | `e2e/performance-budget.e2e.ts`（既存） |
| P16 | 自動画質 | `injectStageDelay('render:…', 20)` → 外す | 3 回の判定（≈ 6 s）で 1 段下がる・トースト・外して 30 s で 1 段戻る | 夜間 | `e2e/adaptive-quality.e2e.ts`（新規） |
| P17 | 公開 URL からの起動 | 配信後と夜間に、公開中の URL をキャッシュなし・ありで開く（光回線相当・モバイル相当の回線制限） | 85 §5.1 の値（回帰の検出のみ） | 夜間・配信ごと | mc-host-web `e2e/live-cold-start.e2e.ts`（新規） |

**記録するもの**: 各シナリオは `perf.*` の値をそのまま JSON に書き、合否に使わない値（P03 など）も残す。perf-baseline が「既存の門は合否しか残さない」と指摘した穴を、ここで閉じる。

---

## 7. どこで落とすか

### 7.1 PR ごと（CI。共有ランナーなので絶対値は見ない）

- P15（既存の門）と P08 の要素数。
- 単体テスト: `ui:hud-sync` の書き込み 0 回、`withStageTiming` が順番と ID を変えない、`stage-groups` に漏れがない、自動画質の判定（偽の時計で）、LRU と同時読み込み 4。
- 起動時の JS の大きさ: 前の版 + 10% で警告（落とさない）。

### 7.2 夜間（T0 = 操作者の Mac。負荷の手順は perf-baseline）

- P01〜P09・P11〜P14・P16 を 5 回ずつ。
- **回帰の判定**: 直近 5 晩の中央値と比べて fps が 10% 以上下がる、p99 が 20% 以上上がる、または §1 のしきい値を割ったら失敗にし、担当（§8）に通知。
- P10 は 2 時間版（R5・R6 の測定）。5 回測るので 1 晩に収まらないときは次の夜に回す。途中でスリープ・負荷 1 分平均 30 超・他の重い作業の開始があった回は無効とし、失敗には数えない。

### 7.3 リリース（DoD-5・DoD-7。completion-criteria の S15 「性能・実行環境・3 ブラウザの再実行」）

- §1 の R1〜R6 を T0 で。P10 は 2 時間版。
- Firefox・Safari でも P01・P02・P04・P09 を回し、値を記録する（R5 は Chrome のみ合否）。
- **新設**の値は、外れても直ちにリリースを止めない。外れた行は現状サイトの V04 に「新設の目安を外れています」として載せる（DoD-5 の合否には数えない）。
- 例外は §4.4「保存して終了」の p95 3 s（変更済み 500 チャンク）。operator 決定（2026-12-23）により、外れたらリリースを止める。

---

## 8. 台帳との対応（27 行）

状態は [../execution/completion-criteria.md](../execution/completion-criteria.md) の監査時点。「この文書」は追加で決めたこと。

| 台帳 | 状態 | 担当 | この文書で決めたこと | シナリオ |
|---|---|---|---|---|
| `parity/performance/fps-rd5` | runtime-only | mc-render / host | 垂直同期を外す、メッシュ数の照合（§1.1） | P01 |
| `parity/performance/fps-rd8` | runtime-only | mc-render / host | 同上 | P02 |
| `parity/performance/frustum-cull-ratio` | runtime-only | mc-render | `perf.chunks.cullRatio` を出す。記録のみ | P03 |
| `parity/performance/teleport-readiness` | runtime-only | mc-worldgen | 「描き終わる」の定義、周り 8 チャンク ≤ 1 s | P04 |
| `parity/performance/test-suite-count` | runtime-only | mc-compose | 単体・E2E の数を夜間レポートに出す（compose はテストだけ。src は変えない） | — |
| `perf/fr-0.1` GPU タイマー | partial | mc-render | 取れないときは `null` と明示 | 全部 |
| `perf/fr-0.2` stage の時間 | **missing** | mc-render（計測）/ mc-host-web（包む） | `withStageTiming`（§5.2）。compose の runFrame は変えない | 全部 |
| `perf/fr-0.3` fps の門 | partial | mc-compose（テスト）/ host | 合否だけでなく値を残す | P15 |
| `perf/fr-1.1` stage の打ち切り | partial | mc-compose（テスト） | 打ち切った stage の後ろが走らないことの契約テスト（src は変えない） | — |
| `perf/fr-1.2` 自動画質 | partial | mc-render | 判定の式・4 段・描画距離は下げない・トースト（§3.4） | P16 |
| `perf/fr-1.3` 固定刻み・delta 上限 | partial | mc-physics / mc-sim | 1 フレーム最大 1 tick、追いつかない（§3.3） | P05 |
| `perf/fr-1.4` 自動保存 | partial | mc-sim / mc-save | 5 秒・変更分だけ・1 切れ 2 ms・設定の削除（§4.5） | P11 |
| `perf/fr-2.1` LRU | implemented | mc-worldgen | 上限 (2d+5)²、保存済みだけ追い出す | P05 |
| `perf/fr-2.2` 同時読み込み | **missing** | mc-worldgen | 上限 4、近い順・視錐台を先 | P04 P05 |
| `perf/fr-2.3` IndexedDB | implemented | mc-save | 1 回 ≤ 200 ms（非同期） | P11 |
| `perf/fr-2.4` 湖の決定性 | implemented | mc-worldgen | （性能の値なし） | — |
| `perf/fr-3.1` LOD | partial | mc-meshing / mc-render | 3 段 | P02 |
| `perf/fr-3.2` 液体は LOD 0 | partial | mc-meshing | — | P02 |
| `perf/fr-3.3` 不透明と水の分割 | implemented | mc-meshing | draw call の上限の前提 | P01 |
| `perf/fr-3.4` AO の共有 | implemented | mc-meshing | — | — |
| `perf/fr-3.5` 光の境界 | implemented | mc-worldgen | 松明 → 明るさ 4 フレーム | P06 |
| `perf/fr-4.1` 部分メッシュ | partial | mc-meshing | 編集の待ち行列を先に処理、古いメッシュを残す | P06 P07 |
| `perf/fr-4.2` 汚れた範囲の待ち行列 | **missing** | mc-worldgen | 同上 | P06 P07 |
| `perf/fr-4.3` 合成パス | partial | mc-render | 自動画質の段 1 | P16 |
| `perf/fr-4.4` 屈折の門 | partial | mc-render | 自動画質の段 2 | P16 |
| `perf/fr-4.5` SSIM | partial（DoD-1 対象外） | mc-render | 自動画質に組み込まない（対象外のまま） | — |
| `perf/fr-4.6` スライスのキャッシュ | **missing**（DoD-1 対象外） | mc-meshing / mc-render | P06 の値が出なければ着手 | P06 |

---

## 9. 実装の PR（60 に追加）

| PR | 所有 | 中身 | 受け入れ |
|---|---|---|---|
| perf-1 | mc-host-web | `withStageTiming`・`stage-groups`・長いタスクの観測・Chrome の起動フラグ（Playwright） | 単体テスト、roster のテストが変わらず通る |
| perf-2 | mc-render | `perf.*` の読み取り（§5.3）、GPU タイマー（fr-0.1）、`meshesForDistance`、GPU バッファの数え上げ | 単体テスト、P01 でメッシュ数が一致 |
| perf-3 | mc-render | 自動画質（§3.4）、描画の解像度、`perf.debug.*` | P16 |
| perf-4 | mc-worldgen / mc-meshing | 同時読み込み 4（fr-2.2）、汚れた範囲の待ち行列（fr-4.2）、編集を先に処理（fr-4.1）、読み込みの順番、`perf.readiness` | P04 P05 P06 |
| perf-5 | mc-sim / mc-save | 5 秒の自動保存を 2 ms の切れに分ける・ワーカーで直列化 | P11 |
| perf-6 | mx-ui | F3 の余力 fps・4 回/秒更新、S06 の fps 表示、自動画質のトースト、S12「自動で画質を調整」、自動保存の間隔の削除、S27 の見える行だけ描く | 単体テスト、P08 |
| perf-7 | mc-host-web | シナリオ P01〜P17 の E2E、夜間ジョブ、回帰の判定、JSON の記録 | 夜間で 5 晩続けて緑 |
| perf-8 | mc-compose（テストのみ） | `test/parity-suite-count.test.ts`・`test/performance-budget.test.ts`（fr-0.3 のしきい値関数）・`test/frame-stage-cancellation.test.ts`（fr-1.1）・`test/autosave-schedule.test.ts`（fr-1.4） | **src は変えない** |
| perf-9 | mc-compose（テスト・スクリプトのみ） | §11 の `perf:compose`・`perf:suite`、結果を `status/v1` で出す（V04 は現状サイトが描く。55） | CI で C02・C04 が合否になる。**src は変えない** |
| doc-2 | mc-compose（文書のみ） | `pr-intake.md` に `perf:compose` の出力欄、`parity-ledger-plan.md` に 225 の注記 | — |

順番: perf-1 → perf-2 → perf-7（測れる状態にしてから直す）→ perf-4・perf-5・perf-3 → perf-6。W-F（検証）と並べて進める。

---

## 10. 決めたこと（2026-11-14。未決は残さない）

| # | 内容 | 決定 |
|---|---|---|
| PQ1 | 描画距離とメッシュ数の数え方 | (2d+1)² 列。合否は設定の描画距離で測る。台帳の 225 は参照の観測値として注記（§1.1-3） |
| PQ2 | T1 の機種 | **Intel Core i5-1235U ＋ Iris Xe・メモリ 16 GB・Windows 11・Chrome 安定版・1920×1080・100% 拡大**を T1 の基準機とし、**self-hosted runner として常設**して夜間に自動で測る。用意できるまで T1 の check は `unmeasurable`（理由「T1 の計測機がまだありません」）。手に入らなければ同じ世代の内蔵 GPU 機で代え、レポートに機種名とレンダラ名を残す |
| PQ3 | マルチプレイの数値 | §4.8 の値を**要件として確定**。mx-multiplayer はこれに合わせる |
| PQ4 | T2（スマホ）の目標 | **描画距離 4 で 30 fps（表示 fps）**。基準機は Pixel 7 / iPhone 13 相当。拡張なので合否にはせず、V04 に記録して悪化を警告する |
| PQ5 | 自動保存の間隔の設定 | 削除（§4.5） |
| PQ6 | 自動画質の段とトースト | §3.4 のとおり。描画距離は自動で変えない |

---

## 11. この repo（mc-compose）自身の性能

compose が持つのは、合成（どのパッケージの stage をどの順で並べるか）、`session.ts` の状態機械、`runFrame` の骨格、QA レジストリのマージ、tick 数の配分（D3）だけである。
**ゲームが重いとき、それが compose のせいか、各パッケージのせいかを人が切り分けられること**がここでの要件になる。compose の時間が小さく一定であることを測って見せ、残りを各パッケージの stage 時間（§5.2）に帰属させる。

### 11.1 測るもの

| ID | 何を | 測り方 | 上限 | 出典 |
|---|---|---|---|---|
| C01 | 合成の組み立て（roster の解決・stage 順序表の検証・依存の検査） | Node のベンチ（実際の roster）／ブラウザでは起動から合成完了まで | Node 50 ms、ブラウザ T0 100 ms | 新設 |
| C02 | フレームの編成コスト（`runFrame` 自体の時間） | Node: 何もしない stage 40 個で `runFrame` 1 回 ／ ブラウザ: `runFrame` 全体の時間 − 包んだ stage 時間の合計（§5.2。compose を変えずに差で出す。**時計の精度が要るので `perf:serve --isolated` でだけ測る**。公開 URL では「測れません」と出す。85 §5.2） | Node 中央値 20 µs ／ ブラウザ p95 0.2 ms | 新設 |
| C03 | tick の配分（D3） | tick サービスが n を返したとき、tick の stage がちょうど n 回走るか（回数）と、1 tick あたりの編成コスト | 回数のずれ 0、1 tick あたり 5 µs | D3・新設 |
| C04 | セッションの遷移 | Node: 7 つのイベントを状態機械に 1 回ずつ通す ／ ブラウザ: イベント発行から `data-session` 属性が変わるまで | Node 1 µs／件、ブラウザ 1 フレーム | UX#4 |
| C05 | 保存して終了の段階（S13）ごとの時間 | `perf.load.phases`（kind = quit） | 合計 p95 3 s（§4.4） | 新設 |
| C06 | QA レジストリのマージ・読み取り | Node: 全名前空間のマージ ／ ブラウザ: `observe` 1 キー | マージ 5 ms、読み取り 1 ms | 新設 |
| C07 | 単体テストの数と時間 | `pnpm test` の結果（ファイル数・テスト数・所要時間・遅いファイル上位 5） | 数は減らない。時間は直近 5 回の main の中央値 + 25% まで | `parity/performance/test-suite-count` |
| C08 | 型検査と compose の配布物の大きさ | `tsc --noEmit` の時間、compose の出力（gzip 後） | 型検査 60 s、出力 20 KB | 新設 |
| C09 | 依存の版 | roster manifest のパッケージ名と版を、すべての計測結果に添える | — （記録のみ） | 新設 |

- **C09 が要る理由**: 性能が変わったとき、compose の変更か依存パッケージの版上げかを V04 のグラフ上で区別するため。版が変わった点に印を付ける。
- C02 が上限を超えたら compose のバグ（PRIME DIRECTIVE: `runFrame` は何も足さない）として扱う。C02 以外が上限を超えたら、その stage の所有者の問題として §8 の担当に回す。

### 11.2 コマンド（この repo に追加。src は変えない）

| コマンド | 中身 | 置き場所 |
|---|---|---|
| `pnpm perf:compose` | C01〜C04・C06 の Node ベンチ（vitest `bench`）。実時間の時計はベンチ用の `ClockPort` 実装（`test/bench/real-clock.ts`）で注入する（src の `Date.now()` 禁止は守る） | `test/bench/*.bench.ts` |
| `pnpm perf:suite` | C07・C08 を測って `perf-results/compose-suite.json` に書く | `scripts/perf-suite.ts` |
| `pnpm status:build` | 全リポジトリの `status/v1` の結果から現状サイトを作る（V04 性能を含む。55 §4） | `scripts/status/build.ts` → `status-site/` |

`pnpm perf:compose` の端末出力（この文言で固定。日本語の後に英語は出さない。CI のログでも読める幅 100 桁以内）:

```
compose の性能（Node v24.13.0 · roster 42 stage · 2026-11-14 13:50）

  項目                         計測値        上限        判定
  C01 合成の組み立て            12.4 ms       50 ms       合格
  C02 フレームの編成（40 stage） 8.1 µs        20 µs       合格
  C03 tick の配分（n=3）        回数一致 · 2.0 µs/tick      合格
  C04 セッションの遷移          0.3 µs/件     1 µs        合格
  C06 QA レジストリのマージ      1.8 ms        5 ms        合格

  5 項目中 5 項目が合格。結果: perf-results/compose-bench.json
```

- 不合格の行は判定を「不合格」にし、最後の行を「5 項目中 4 項目が合格。不合格: C02（上限の 1.6 倍）」にする。終了コードは不合格があれば 1。
- 値が測れなかった行は「測れない（理由）」。理由の文: 「roster を読めません」「ベンチが時間内に終わりません」。

### 11.3 compose の PR で何を見るか

- CI で `pnpm perf:compose` を回し、**C02 と C04 だけ**を合否にする（他は共有ランナーの揺れが大きい）。
- PR の説明に `perf:compose` の出力を貼る欄を `docs/execution/pr-intake.md` に追加する（doc-2）。

---

## 12. 性能の結果の見え方

人がゲームを操作して性能を確かめる画面（旧 V03 性能モニタ・旧 12.3 の手順）は置かない（50 の方針）。
システムが測った結果は現状サイトの **V04 性能**（[55 §5.4](./55-status-site.md#54-v04-性能)）に描画する。

| 区画 | 中身 | 規則 |
|---|---|---|
| 切り替え | 「ゲーム」「この repo（compose）」 | URL の `#` に持つ |
| 結論の帯 | 「リリース条件 R1〜R6: {n} / 6 合格 · 回帰 {m} 件」 | 回帰が 1 件でもあれば橙 |
| 公開 | 「公開 {url} · v{version} · 煙テスト {verdict} · タイトルまで {a} 秒 / {b} 秒」（P17） | 85 §5.1 |
| R1〜R6 の表 | 条件・しきい値・最新値・5 回の範囲・判定 | 判定は 55 §4.2 の 5 種類 |
| シナリオ P01〜P17 | 行を押すと、その計測のフレーム時間のグラフ（全フレーム。上限線と 50 ms 線）、stage の内訳（予算と実測）、長いタスクの一覧、ロードの段階 | `PerfEvidence`（§5.5）から描く |
| 推移のグラフ | 指標ごとに直近 30 回。しきい値の横線。**依存の版が変わった回に縦の点線と版名**（C09）。compose の変更の回に「compose」の印 | 点を押すとその回の値と変わった依存 |
| 回帰の一覧 | 「{指標} が {前の中央値} → {今回}（{割合}）。疑わしい変更: {パッケージ@版}」 | §7.2 の判定に合ったものだけ |
| 台帳 27 行 | §8 の表に最新の値と状態 | missing の行は赤い左線 |
| compose | C01〜C09 の最新値と推移、`perf:compose` の出力そのもの | |
| 測れなかったもの | 指標と理由（「GPU タイマーが使えません」「Chrome 以外のためヒープを測れません」「時計の精度が足りません（公開 URL）」） | 隠さずに出す |
