# 10 起動からワールド開始まで

共通の決まりは [00-foundations.md](./00-foundations.md)。各画面は次の順で書く:
目的 → 所有 → 入口/出口 → レイアウト → 要素 → 状態 → 振る舞い → キー → 文言 → a11y → 例外 → テスト。

---

## S01 タイトル

**目的**: 初回は 1 クリックで新しいワールドへ、2 回目以降は 1 クリックで続きへ（UX#1, P1）。

**所有**: mx-ui `main-menu`（既存 `src/domain/main-menu.ts` を拡張）。最後に遊んだワールドの取得は mc-save の索引。

### 入口 / 出口

| 入口 | 出口（操作 → 行き先） | セッション |
|---|---|---|
| 起動直後（S30 の検査を通過）、`TeardownCompleted` | 主ボタン「新しいワールド」→ S02 | Title のまま |
| | 主ボタン「続きから」→ S04 | `WorldSelected(最後のワールド)` |
| | 「ワールド一覧」→ S03 /「マルチプレイ」→ S15 /「設定」→ S12（`from: 'title'`）/「遊び方」→ S16 | Title のまま |

### レイアウト（1280×720 基準）

| 領域 | 位置・寸法 | 中身 |
|---|---|---|
| 背景 | 全面 | 夜明け前の空と段々の丘（静止画。描画エンジンの実景は使わない＝読み込みを待たせない） |
| タイトル | 左 96, 上 88, 幅 620 | `app.title`（72px, DotGothic16, 影 4px）、副題 18px |
| 主ボタン | 左 96, 上 272, 幅 440, 高さ 76 | 2 行: 動詞（26px）＋ 説明（13px）。初期フォーカス |
| 副ボタン 3 つ | 主ボタンの下 12, 3 等分 grid, 高さ 52 | ワールド一覧 / マルチプレイ / 設定 |
| 操作ヒント | 副ボタンの下 | `Enter` で決定、`↑↓` で選択 |
| フッター | 下 68 | 左: 版と「セーブはこのブラウザに保存されます」、右: 「遊び方」「日本語 / English」 |

### 状態

| 状態 | 条件 | 主ボタン | 副 |
|---|---|---|---|
| `firstRun` | 索引にワールドが 0 件 | 「新しいワールド」＋「サバイバル · ノーマル · すぐに始まります」 | 3 つ |
| `returning` | 1 件以上 | 「続きから」＋「<名前> · <モード> · 最終プレイ <相対時刻>」 | 「新しいワールド」を主ボタンの直下に副ボタンとして追加 |
| `returningNeedsRecovery` | 最後のワールドの終了処理フラグが `false` | 「続きから（復元）」＋「前回の終了が完了していません」 | 同上 |
| `lockedElsewhere` | 最後のワールドが他タブで開かれている | 主ボタンを「新しいワールド」に戻し、「<名前> は別のタブで開かれています」を下に | 同上 |

### 振る舞い

- **ネットワーク入力欄を置かない**（UX#1）。マルチプレイは S15 へ分ける。
- 最初の操作（クリック・キー）で `AudioContext.resume()`（00 §11）。解錠後にタイトルの曲を始め、ボタンの操作音も鳴る（70 §Q3）。それまで右下に「クリックで音が出ます」（13px, subtle）。
- 主ボタンは常にフォーカス表示（橙の外枠）を出す。キーボード利用者が Enter で始められることを示すため。
- 言語ボタンは即時に切り替え（再読み込みなし）。フォーカス位置を保つ。

### キー

`↑` `↓` `Tab`: 移動 / `Enter` `Space`: 決定 / `H`: 遊び方 / `Esc`: 何もしない

### 文言

| キー | ja | en |
|---|---|---|
| `app.title` | ツミキの大地 | Tsumiki Lands |
| `title.tagline` | 掘って、作って、夜を越える。 | Dig, build, survive the night. |
| `title.newWorld` | 新しいワールド | New World |
| `title.newWorldSub` | サバイバル · ノーマル · すぐに始まります | Survival · Normal · Starts right away |
| `title.continue` | 続きから | Continue |
| `title.continueSub` | {name} · {mode} · 最終プレイ {relative} | {name} · {mode} · Played {relative} |
| `title.worlds` | ワールド一覧 | Worlds |
| `title.multiplayer` | マルチプレイ | Multiplayer |
| `title.settings` | 設定 | Settings |
| `title.howToPlay` | 遊び方 | How to Play |
| `title.storageNote` | セーブはこのブラウザに保存されます | Saves are stored in this browser |
| `title.audioHint` | クリックで音が出ます | Click to enable sound |
| `title.lockedElsewhere` | {name} は別のタブで開かれています | {name} is open in another tab |

### テスト

- mx-ui DOM: `firstRun` / `returning` / `returningNeedsRecovery` / `lockedElsewhere` の 4 状態で、主ボタンが 1 つ・文言が正しいこと。`input` 要素が 0 個であること（UX#1）。
- mx-ui DOM: 言語切替でボタンの数と順番が変わらないこと。
- E2E（mc-host-web）: サイトデータを消して開き、1 クリックで S02 へ。主ボタン以外の緑ボタンが無いこと。

---

## S02 新しいワールド

**目的**: 既定値のまま 1 回押せば始まる。迷う項目は畳む。

**所有**: mx-ui（新設 `create-world-view`）。シード → 数値の変換は mc-worldgen。

### 入口 / 出口

| 入口 | 出口 |
|---|---|
| S01「新しいワールド」、S03「新しいワールド」 | 「ワールドを作成」/ `Enter` → `WorldSelected(新しい WorldId)` → S04 |
| | 「キャンセル」/「タイトルへ戻る」/ `Esc` → 呼び出し元（S01 か S03） |

### レイアウト

中央パネル 760×640（左 260, 上 40）。上から: 見出し＋戻る / ワールド名 / ゲームモード（2 枚のカード）/ 難易度（4 択の分割ボタン＋説明 1 行）/ 詳細設定（折りたたみ）/ 主ボタン（幅いっぱい, 高さ 60）＋キャンセル。

### 項目

| 項目 | 部品 | 既定値 | 制約・説明 |
|---|---|---|---|
| ワールド名 | テキスト | 「新しいワールド」（重複時は「新しいワールド (2)」） | 1〜32 書記素。空なら作成ボタン無効＋理由 |
| ゲームモード | 2 枚の選択カード（`role="radio"`） | サバイバル | 説明文を各カードに。クリエイティブを選ぶと難易度欄の説明を「敵は襲ってきません」に |
| 難易度 | Segmented 4 択 | ノーマル | 選ぶたびに説明を 1 行で更新（下の文言） |
| 詳細: シード | テキスト | 空（ランダム） | 文字列も可。数値以外は mc-worldgen の規則でハッシュ化 |
| 詳細: ワールドタイプ | select | 標準 | 標準 / 平坦 |
| 詳細: ボーナスチェスト | Toggle | オフ | **実装する（Q4）**。中身と置き方は [70 §Q4](./70-scope-decisions.md#q4-ボーナスチェスト拡張) |

### 振る舞い

- 作成を押した瞬間に S04 を出す（UX#2: 500ms 以内。生成の開始を待たない）。
- WorldId は作成時に発行し、索引にはロード成功時に書く（途中で失敗したワールドを一覧に残さない。失敗時は Unloading で掃除）。
- 詳細設定を開いた状態は覚えない（毎回畳んで出す）。

### 文言（抜粋）

| キー | ja | en |
|---|---|---|
| `create.title` | 新しいワールド | New World |
| `create.name` | ワールド名 | World name |
| `create.mode.survival` | サバイバル | Survival |
| `create.mode.survivalDesc` | 資源を集め、空腹と夜の敵に備える | Gather resources, stay fed, survive the night |
| `create.mode.creative` | クリエイティブ | Creative |
| `create.mode.creativeDesc` | すべてのブロックを無制限に使える。敵は襲わない | Unlimited blocks. Mobs won't attack |
| `create.diff.peaceful` | ピース: 敵は出ず、空腹で体力は減りません。 | Peaceful: no hostile mobs, no hunger damage. |
| `create.diff.easy` | イージー: 敵のダメージが少なく、出現数も少なめです。 | Easy: mobs deal less damage and appear less often. |
| `create.diff.normal` | ノーマル: 最初の夜は開始から約9分後。日没30秒前に警告します。 | Normal: first night in about 9 minutes. You'll be warned 30 s before dusk. |
| `create.diff.hard` | ハード: 敵のダメージ1.5倍。空腹で体力が尽きることがあります。 | Hard: 1.5× mob damage. Hunger can be fatal. |
| `create.advanced` | 詳細設定（シード・ワールドタイプ） | More options (seed, world type) |
| `create.seedHint` | シード（空欄でランダム） | Seed (blank for random) |
| `create.submit` | ワールドを作成 | Create World |
| `create.nameEmpty` | ワールド名を入れてください | Enter a world name |

> 難易度の説明の数値（約 9 分、30 秒前、1.5 倍）は completion-criteria の「Balance and progression targets」に合わせている。値を変えたら文言も変える（文言テストで値を定数から差し込む）。

### テスト

- DOM: 既定値のまま Enter で `WorldSelected` が 1 回だけ出る（二重押し防止）。
- DOM: 名前が空で作成ボタンが `disabled` かつ `aria-describedby` が理由を指す。
- DOM: 詳細を開いても主ボタンが画面内に見える（720 高さ）。

---

## S03 ワールド一覧

**目的**: 続きから・別のワールド・管理（複製・書き出し・削除）。「2 つ目のワールドでも壊れない」（plan §3.8）を自動テストが確かめる場所（2 周目のテスト。50 §2.2）。

**所有**: mx-ui（新設 `world-list-view`）。一覧・複製・書き出し・削除・容量は mc-save、タブ間の排他は mc-host-web。

### 入口 / 出口

| 入口 | 出口 |
|---|---|
| S01「ワールド一覧」 | 行の「遊ぶ」/ 行で Enter → `WorldSelected` → S04 |
| | 「新しいワールド」→ S02 /「ファイルから読み込む」→ ファイル選択 → 一覧に追加 |
| | 「戻る」/ Esc → S01 |

### 行の中身

サムネイル 120×68（最後の終了時に撮る。無ければバイオーム色の無地）/ 名前 22px / 説明 13px「モード · 難易度 · プレイ時間 · 最終プレイ · ゲーム内日数」/ 右に「遊ぶ」と「…」（その他）。

| 行の状態 | 表示 | 「遊ぶ」 |
|---|---|---|
| 通常 | 上記 | 副ボタン（最後に遊んだ行だけ主ボタン＋「最後に遊んだ」バッジ） |
| 要確認（終了処理フラグ false） | 橙のバッジ「要確認」＋「前回の終了処理が完了していません。開くと最後の保存から復元します（失われる可能性: 最大 5 秒分）」 | 「復元して遊ぶ」 |
| 他のタブで使用中 | 灰色「別のタブで開かれています」 | 無効＋理由 |
| 新しい版で作られた | 「この版では開けません（作成: v{x}）」 | 無効＋理由 |
| 古い版 | 「開くと新しい形式に変換します。変換前に自動で書き出します」 | 「変換して遊ぶ」 |

### その他メニュー

名前を変える / 複製 / ファイルに書き出す（`.zip`、ファイル名 `<名前>-<日付>.zip`）/ 削除…

### 削除の確認（ConfirmDialog）

- 見出し「「{name}」を削除しますか？」、本文「{playTime} の進行が消え、元に戻せません。残したい場合は先に「書き出す」でファイルに保存してください。」
- 確認入力: ワールド名と完全一致で「削除する」が有効になる。初期フォーカスは「やめる」。
- ボタン: 書き出す / やめる / 削除する（danger）。

### その他

- 並び順: 最終プレイの新しい順。検索欄（名前の部分一致、かな/カナ同一視）。
- 下部に保存容量のバー（`navigator.storage.estimate()`）。**origin（nerima-games.github.io）全体の量なので「このサイト全体の保存容量」と書き、その下に自分のワールドの合計（mc-save が数える）を出す**（85 §3）。90% 以上で橙。`persist()` が拒否されていれば注意文。
- 0 件のとき: 「まだワールドがありません」＋主ボタン「新しいワールド」。

### テスト

- DOM: 5 種類の行状態の表示と「遊ぶ」の有効/無効。
- DOM: 削除は名前一致まで無効、初期フォーカスが「やめる」。
- E2E（2 周目）: A で遊ぶ → 終了 → B → 終了 → A。A の位置・持ち物・時刻が一致（session の `roundTripEvents` と同じ列）。
- E2E: 2 タブで同じワールドを開くと 2 つ目が拒否される。

---

## S15 マルチプレイ

**目的**: ネットワーク入力をここに閉じ込める（UX#1）。失敗しても入力を消さず、理由を言う。

**所有**: mx-ui（新設 `multiplayer-join-view`）、接続の状態機械と失敗理由は mx-multiplayer（protocol 11、D2）。

### 項目

| 項目 | 既定値 | 検証 |
|---|---|---|
| サーバのアドレス | 最後に参加したもの | `host:port`。`wss://` を付けて接続（ページが https の場合 ws は使えない）。ポート省略時は既定ポート |
| 表示名 | 前回の値、無ければ空 | 3〜16 書記素。最終判断はサーバ |
| 最近のサーバ（最大 5） | — | 名前・アドレス・人数・応答時間（開いたときに問い合わせる。失敗したら「応答なし」）。版違いは橙で「バージョンが異なります（サーバ {a} / この版 {b}）」 |

### 状態（`idle` / `connecting` / `failed`）

`connecting` は 3 段階を表示: 「1 サーバに接続」「2 バージョン確認」「3 ワールドを受信」。3 が始まったら S04 に切り替える（`WorldSelected`）。

| 失敗理由（mx-multiplayer のタグ） | 表示 |
|---|---|
| `Timeout` | サーバに接続できませんでした（10秒間応答なし）。アドレスの綴りと、サーバが起動しているかを主催者に確認してください。 |
| `Refused` / `DnsFailed` | サーバが見つかりません。アドレスを確認してください。 |
| `ProtocolMismatch` | バージョンが合いません（サーバ {server} / この版 {client}）。どちらかを更新してください。 |
| `NameRejected` | その表示名は使えません: {serverReason} |
| `Full` | 満員です（{n}/{max}）。 |
| `InsecureContext` | このページからは暗号化されていない接続（ws://）を使えません。 |
| `OriginRejected` | サーバがこのページからの参加を許可していません。主催者に確認してください。（85 §6） |

パネルの下に 1 行「マルチプレイには、主催者が用意したサーバのアドレスが必要です。」（`mp.needServer`。GitHub Pages では公式サーバを置けないため。85 §6）。

失敗パネルは `role="alert"`、入力値は残す、アドレス欄は赤枠、フォーカスはアドレス欄へ。「詳細」行に `timeout · protocol 11 · 試行 n 回目`（等幅, 12px）。

### テスト

- DOM: 6 種類の失敗理由がそれぞれ日本語・英語で出て、入力が消えない。
- E2E: 停止中のサーバ → 理由表示 → 起動 → 「もう一度参加」で S04 の段階に「サーバに接続」が出る。

---

## S04 ロード中

**目的**: 作成ボタンから最初の地形が見えるまで、進捗を途切れさせない（UX#2）。最後に「クリックして開始」で、ポインタロックと音声を解錠する。

**所有**: mx-ui `loading-screen`（既存。最低表示時間の規約は mx-ui のテストが持つ）。段階の進捗は各所有者（mc-save 読み込み、mc-worldgen 生成、mc-meshing、mc-render）から mc-host-web が集めて渡す。

### 段階（シングル）

| # | 名前 | 進捗の出し方 | 所有 |
|---|---|---|---|
| 1 | ワールドを準備 | 不定（スピナーではなく「保存データを確認中」の文） | mc-save |
| 2 | 周りの地形を生成 | `{done} / {total} チャンク`（total は描画距離から計算。描画距離 8 なら 17×17=289。S04 キャンバスの 169 は描画距離 6 の例） | mc-worldgen |
| 3 | 地形の形を組み立て | 処理中 | mc-meshing |
| 4 | 最初の景色を描画 | 描画中 | mc-render |

マルチでは 1 の前に「サーバに接続」、2 を「ワールドを受信」に置き換える。

### レイアウト

中央 640 幅: モードと難易度（14px）/ ワールド名（40px）/ 全体バー（高さ 28）/ 段階のリスト（各 40px, 状態の四角: 灰=待機・橙=実行中・緑=完了・赤=失敗）/ 完了後「クリックして開始」（主ボタン, 2 行）または実行中「キャンセルしてタイトルへ」/ 下にヒント 1 つ（ランダムではなく、初回は必ず「原木 → 板材 → 作業台 → 木のツルハシ」）。

### 振る舞い

- S02 の決定から **500ms 以内に表示**。段階 1 の開始を待たない。
- 全体バーは各段階の重みで合成（1: 10%, 2: 55%, 3: 20%, 4: 15%）。**後戻りしない**（単調増加）。
- 「最初の地形が描かれた」まで消さない。判定は mc-render の最初のチャンク描画イベント（≠ 生成完了）。
- 完了したら `LoadSucceeded` を送り、「クリックして開始」を出す。クリックで `requestPointerLock()` と `AudioContext.resume()` を**同じハンドラ内で**呼ぶ。その後 S05（初回）または S06。
- 10 秒以上進捗が変わらなければ、下に「時間がかかっています。描画距離を下げると速くなります」（設定へのリンクは出さない＝ロードを中断させない）。
- キャンセル: `QuitToTitleRequested` → S13（終了処理を表示）→ S01。
- 失敗: `LoadFailed` → 該当段階を赤にし、理由と「タイトルへ」（S13 経由）。シード・ワールド名・段階を「詳細」に。

### 文言（抜粋）

| キー | ja | en |
|---|---|---|
| `loading.prepare` | ワールドを準備 | Preparing world |
| `loading.generate` | 周りの地形を生成 | Generating terrain |
| `loading.mesh` | 地形の形を組み立て | Building terrain |
| `loading.render` | 最初の景色を描画 | Drawing the first view |
| `loading.chunks` | {done} / {total} チャンク | {done} / {total} chunks |
| `loading.clickToStart` | クリックして開始 | Click to Start |
| `loading.clickToStartSub` | マウスで見回せるよう、カーソルを画面に固定します（Esc で解除） | Locks the cursor so you can look around (Esc to release) |
| `loading.cancel` | キャンセルしてタイトルへ | Cancel and return to title |
| `loading.slow` | 時間がかかっています。描画距離を下げると速くなります | This is taking a while. Lower render distance loads faster |
| `loading.tipFirst` | 木を長押しして原木を集めましょう。原木 → 板材 → 作業台 → 木のツルハシ、の順に作れます。 | Hold the mouse on a tree to collect logs. Logs → planks → crafting table → wooden pickaxe. |

### テスト

- E2E（UX#2）: 作成クリックから `data-screen="S04"` の表示まで ≤ 500ms、以降 `ui.lastScreenTimings` で途切れ 0、`LoadSucceeded` 前に S04 が消えない。
- DOM: 進捗が単調増加（逆戻りする入力を与えても表示は戻らない）。
- E2E: キャンセルで S13 を経由して S01（`Loading → Unloading → Title`）。

---

## S30 起動できないとき・異常終了

**目的**: 黒い画面や無言の停止を作らない。何が起きたか・どうすればよいか・報告用の詳細を出す。

**所有**: 起動前の検査と致命的エラーの捕捉は mc-host-web。表示は mx-ui（ただし WebGL / 書体 / mx-ui の読み込み自体が失敗した場合に備え、**`index.html` にプレーンな HTML の最小版を持つ**）。

| 種類 | 検出 | 表示 | ボタン |
|---|---|---|---|
| `webgl` | `canvas.getContext('webgl2')` が null | このブラウザでは3D表示ができません（対処 3 つ） | もう一度試す |
| `storage` | IndexedDB の open が `SecurityError` 等 | ワールドを保存できない状態です。このタブを閉じると進行が消えます | 保存なしで遊ぶ（以後 S06 右上に常時「保存されません」）/ くわしく |
| `crash` | stage の fiber 失敗、未捕捉の例外、`webglcontextlost` 後に復元失敗 | 問題が起きたため、ゲームを止めました。最後の自動保存（{time}）までのデータは残っています | タイトルへ（`QuitToTitleRequested` → S13 → S01）/ 詳細をコピー |
| `outdated` | 配信中の `version.json` の版 ≠ 実行中の版（タイトル表示中だけ、10 分ごとに確認。85 §4.4） | 新しい版があります。保存データはそのまま使えます | 今すぐ更新 / あとで |
| `updated` | 遅れて読むファイル（動的 import・音）が 404（配信で入れ替わった。85 §4.2） | 新しい版に入れ替わりました。続けるには読み込み直す必要があります | 保存して読み込み直す（InGame なら S13 の保存段階 → `location.reload()`） |
| `framed` | `window.top !== window.self` | このページは直接開いてください | 新しいタブで開く（ゲームは始めない） |

- `crash` は可能なら保存を 1 回試みてから S13 に入る（保存段階の失敗は S13 の失敗表示へ）。
- 「技術的な詳細」は `<details>`。版・seed・セッション状態・最後の stage id・エラーの要約。**個人情報（表示名・アドレス）を含めない**。
- 致命的エラーが 2 回連続で同じ stage から出たら、次回起動時に S01 の下に「前回は {stage} で止まりました。描画距離を下げて試してください」を 1 回出す。

### テスト

- DOM: 4 種類の表示。
- E2E: WebGL2 を無効化した起動（Playwright の `--disable-webgl2` 相当）で `webgl` が出る。stage に例外を注入する QA ビルドで `crash` → S13 → S01。
