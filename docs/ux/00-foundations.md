# 00 基礎 — すべての画面に共通する決まり

各画面の仕様（10〜30）はここを前提に書いている。画面仕様に書いていないことは、ここに従う。

---

## 1. 原則

| # | 原則 | 具体的には |
|---|---|---|
| P1 | **1 クリックで遊び始められる** | タイトルの主ボタンは常に 1 つ。初回は「新しいワールド」、2 回目以降は「続きから」 |
| P2 | **画面の情報だけで遊べる** | 次の目標（S06）、作れるもの（S08/S09）、足りない理由（全作業 UI）を常に画面に出す |
| P3 | **理由のない「できない」を作らない** | 無効なボタン・選べない項目には必ず理由を並べて書く（`aria-describedby` で結ぶ） |
| P4 | **失うものがある操作は 1 段階確認する** | ワールド削除・保存せず終了・取引の大量実行。確認は「名前の入力」か「もう 1 クリック」。ただしプレイ中の操作は確認しない |
| P5 | **状態は飛ばせない** | 終了は必ず Unloading（S13）を通る。キャンセルも失敗も同じ |
| P6 | **変更は即時・自動保存** | 設定に保存ボタンはない。保存失敗は通知する（S14） |
| P7 | **内部 ID を出さない** | `minecraft:` 接頭辞・snake_case・数値 ID を表示しない。例外は F3（S20）だけ |
| P8 | **ゲーム UI と検証 UI を見た目で分ける** | 検証 UI は青・等幅・角なし。ゲーム UI に青の等幅を使わない |
| P9 | **キーボードだけで全画面を操作できる** | Tab / Shift+Tab / Enter / Space / Esc / 矢印。マウス専用の操作を作らない（スロット操作にもキー代替を用意） |
| P10 | **商標と既存素材を使わない**（D6, D16） | 画面・タブ名・`aria-label` に「Minecraft」を出さない。既存作品の文章・画像・音を使わない |

---

## 2. 実装先（どのパッケージに書くか）

PRIME DIRECTIVE と `docs/execution/ownership-map.md` に従う。迷ったら下の表で決める。

| 種類 | 実装先 | 例 |
|---|---|---|
| 画面の DOM・表示用の view model・UI の状態機械 | **mx-ui** | 全画面のレイアウト、`UiOverlay` スタック（§3.2）、トースト列 |
| ゲーム状態（体力・持ち物・かまどの進捗・設定値） | **mc-sim**（正）。UI は購読するだけ | `vitals-*`, `crafting`, `furnace`, settings service |
| 規則の計算（レシピ判定、金床費用、取引在庫） | mc-sim / mc-kernel / mx-gameplay（ownership-map どおり） | UI は結果を表示するだけ。UI で計算し直さない |
| 入力の取得（キー・マウス・ゲームパッド・タッチ） | **mc-render** `browser-input-adapter`, `input-bindings` | `event.code` → `InputAction` |
| ポインタロック・`visibilitychange`・`beforeunload`・Web Locks・AudioContext 解錠・起動前検査 | **mc-host-web** | §4 のポインタ状態機械、S30 の検査 |
| セッション状態機械（5 状態）と遷移表 | **mc-compose** `src/domain/session.ts`（既存） | この仕様で compose に足すものは**ない** |
| 保存の実行・失敗の検出 | mc-save（実行）→ mc-host-web（配線）→ mx-ui（表示） | S13, S14 |
| 接続状態・再接続 | mx-multiplayer | S15, S19 |
| 検証の結果の表示（現状サイト V01〜V07） | **mc-compose**（ゲームの外の GitHub Pages。[55](./55-status-site.md)） | ゲームの中に検証の画面は置かない（50） |

> compose に足してよいのは、UI 由来の stage を骨格のどこに置くかの**順序**だけである。
> UI の stage id は `ui:` 名前空間（既存の `ui:hud-sync`, `ui:overlay-sync`）で、`hud-sync` フェーズに入る。新しい stage を足す場合も `ui:` を使い、骨格は変えない。

---

## 3. 状態機械

状態は **3 つの独立した機械**で表す。混ぜない。

```
SessionState (compose)     : Title ⇄ Loading → InGame ⇄ Paused → Unloading → Title
UiOverlay stack (mx-ui)    : [] | [inventory] | [pause, settings] | ...
PointerState (mc-host-web) : Unlocked | Requesting | Locked | ReleasingForUi | Cooldown
```

### 3.1 セッション（既存 `src/domain/session.ts`。変更しない）

| 現在 | イベント | 次 | UI 上の引き金 |
|---|---|---|---|
| Title | `WorldSelected` | Loading | S02「ワールドを作成」、S03「遊ぶ」、S01「続きから」、S15「参加」 |
| Loading | `LoadSucceeded` | InGame | 最初の地形の描画完了（**クリック待ちの前**。§3.1.1） |
| Loading | `LoadFailed` | Unloading | 生成・読み込み・接続の失敗 |
| Loading | `QuitToTitleRequested` | Unloading | S04「キャンセルしてタイトルへ」 |
| InGame | `PauseRequested` | Paused | §4 のポインタ解除、Esc、`visibilitychange: hidden`、H（遊び方を開く。シングル） |
| InGame | `QuitToTitleRequested` | Unloading | S11「保存してタイトルへ」、S19 切断ダイアログ「タイトルへ」、S30 致命的エラー |
| Paused | `ResumeRequested` | InGame | S07「ゲームに戻る」、画面クリック、Esc（オーバーレイが `pause` だけのとき） |
| Paused | `QuitToTitleRequested` | Unloading | S07「保存してタイトルへ」 |
| Unloading | `TeardownCompleted` | Title | S13 の 4 段階がすべて完了 |

#### 3.1.1 Loading 完了と「クリックして開始」

- `LoadSucceeded` は**最初の地形が描かれた時点**で送る。S04 はそこで「クリックして開始」を出す。
- 「クリックして開始」は**セッション遷移ではない**。ブラウザがポインタロックと AudioContext に利用者の操作を要求するための、InGame 中の待ち状態である。
- この待ちの間、シングルプレイではシミュレーションを進めない。実装は「InGame かつ `PointerState !== Locked` かつ シングル」の間 `isSimulating` を偽にする**ホスト側の判定**で行う（compose の `isSimulating` は変えない。ホストが frame を回すかどうかを決める）。
- マルチプレイではサーバの時間が進むので、待ちの画面に「マルチプレイ中は時間が進んでいます」を出す。

#### 3.1.2 マルチプレイとセッション

| 操作 | シングル | マルチ |
|---|---|---|
| Esc | `PauseRequested` → Paused。シミュレーション停止 | **Paused に遷移するが、ホストは frame を止めない**。S07 に「時間は止まりません」 |
| 死亡 | InGame のまま `death` オーバーレイ | 同じ |
| 眠る | 5 秒で朝 | 全員が眠るまで待つ（S18 `waiting`） |
| 保存して終了 | 4 段階 | 「サーバから切断」に置き換え。保存段階はサーバ側（表示は「切断」「停止」「解放」の 3 段階） |

### 3.2 UI オーバーレイ（mx-ui に新設）

```ts
// mx-ui/src/domain/ui-overlay.ts（新設）
export type ContainerKind =
  | 'crafting' | 'furnace' | 'chest' | 'largeChest'
  | 'enchanting' | 'anvil' | 'brewing' | 'trading'

export type UiOverlay =
  | { readonly _tag: 'inventory' }
  | { readonly _tag: 'creativeInventory' }
  | { readonly _tag: 'container'; readonly kind: ContainerKind; readonly at: BlockAddress | EntityId }
  | { readonly _tag: 'chat'; readonly draft: string }
  | { readonly _tag: 'playerList' }            // Tab 押下中のみ
  | { readonly _tag: 'sleeping' }
  | { readonly _tag: 'death'; readonly cause: DeathCause; readonly at: WorldPosition }
  | { readonly _tag: 'dimensionTravel'; readonly to: DimensionId }
  | { readonly _tag: 'ending' }
  | { readonly _tag: 'disconnected'; readonly attempt: number }
  | { readonly _tag: 'pause' }
  | { readonly _tag: 'settings'; readonly from: 'title' | 'pause'; readonly tab: SettingsTab }
  | { readonly _tag: 'howToPlay'; readonly from: 'title' | 'pause'; readonly tab: HelpTab }

export type UiOverlayStack = ReadonlyArray<UiOverlay> // 末尾が最前面
```

`ui:overlay-sync` stage がこのスタックを DOM に反映する。スタックの変更は純粋関数 `openOverlay` / `closeTop` / `closeAll` / `replaceTop` で行い、**拒否は `undefined` を返す**（`session.ts` の `transition` と同じ流儀）。

#### 開ける組み合わせ

| 最前面 \ 開きたい | inventory | container | chat | pause | settings | howToPlay | death | dimensionTravel | ending | disconnected |
|---|---|---|---|---|---|---|---|---|---|---|
| （なし） | ○ | ○ | ○ | ○ | × | ○（H） | ○ | ○ | ○ | ○ |
| inventory / container | 置換 | 置換 | × | ○（重ねる） | × | × | **全部閉じて** ○ | 全部閉じて ○ | × | 全部閉じて ○ |
| chat | × | × | — | ○ | × | × | 全部閉じて ○ | 全部閉じて ○ | × | 全部閉じて ○ |
| pause | × | × | × | — | ○（重ねる） | ○（重ねる） | ×（死亡は pause を閉じてから表示） | × | × | 全部閉じて ○ |
| settings / howToPlay | × | × | × | × | — | × | × | × | × | 全部閉じて ○ |
| death | × | × | ○（マルチのみ） | ○ | × | × | — | × | × | 全部閉じて ○ |
| dimensionTravel / ending | × | × | × | × | × | × | × | — | — | 全部閉じて ○ |

- 「全部閉じて」= コンテナを閉じるとき、カーソルに持っていたアイテムは**持ち物へ戻し、入らなければ足元に落とす**（失わない）。
- `disconnected` は常に最優先。
- `death` 中に `pause` を開いた場合（シングル）、閉じると `death` に戻る。

#### Esc の優先順位（上から最初に当てはまるもの 1 つだけ）

1. キー割り当ての入力待ち（S12）→ 入力待ちを取り消す
2. テキスト入力に IME 変換中 → 何もしない（ブラウザに任せる）
3. 開いているドロップダウン・確認ダイアログ → それを閉じる
4. 最前面が `settings` / `howToPlay` → 閉じて呼び出し元へ（`from`）
5. 最前面が `chat` → 閉じる（下書きは保持）
6. 最前面が `inventory` / `creativeInventory` / `container` → 閉じて InGame へ（ポインタ再ロック）
7. 最前面が `pause` → `ResumeRequested`
8. 最前面が `death` / `dimensionTravel` / `ending` / `disconnected` → **何もしない**（誤操作で抜けない）
9. オーバーレイなし・InGame → `PauseRequested`

E（持ち物キー）は 6 と同じ扱い（開いていれば閉じる）。T（チャット）は chat 以外が開いているとき無視する。

### 3.3 シミュレーションを進めるか（ホストの判定）

```
advance = session._tag === 'InGame'
       && (multiplayer || pointer === 'Locked' || overlayTopAllowsSim)
overlayTopAllowsSim = top ∈ { inventory, creativeInventory, container, chat, playerList, sleeping, death }
```

- シングルでも、持ち物・作業 UI・チャットを開いている間は時間が進む（参照実装と同じ）。止まるのは Paused とクリック待ちだけ。
- `dimensionTravel` 中はシングルで停止・無敵、マルチではサーバが無敵を付ける。

### 3.4 ポインタ（mc-host-web に新設）

```
Unlocked --(canvas click / Resume)--> Requesting
Requesting --pointerlockchange(locked)--> Locked
Requesting --pointerlockerror--> Cooldown      // Chrome: Esc 直後 ~1s は拒否される
Cooldown --(1000ms 経過)--> Unlocked           // S07 に relockFailed を出し、次のクリックで再試行
Locked --(UI が開く: inventory/container/chat/settings...)--> ReleasingForUi
ReleasingForUi --pointerlockchange(unlocked)--> Unlocked   // ★ PauseRequested を送らない
Locked --pointerlockchange(unlocked)（ReleasingForUi 以外）--> Unlocked + PauseRequested
```

- **意図した解除**（UI を開くため）は `ReleasingForUi` を経由させ、一時停止しない。
- **意図しない解除**（Esc、Alt+Tab、ウィンドウ外クリック、OS ダイアログ）は同じフレーム内で `PauseRequested` を送る（UX#4: 1 フレーム以内）。
- UI を閉じたら、閉じた操作（キー押下・クリック）の**同じイベントハンドラ内**で `requestPointerLock()` を呼ぶ（利用者の操作の中でないと拒否される）。
- `requestPointerLock({ unadjustedMovement: true })` を試し、未対応なら引数なしで再試行。
- `document.visibilityState === 'hidden'` になったら、ポインタに関係なく `PauseRequested`（シングル）。
- タッチ端末（`pointer: coarse` かつキーボードなし）ではポインタロックを使わない。§4.4。

---

## 4. 入力

### 4.1 既定のキー割り当て（`event.code` で判定）

| 操作 | キー | 文脈 |
|---|---|---|
| 前・左・後・右 | `KeyW` `KeyA` `KeyS` `KeyD` | ゲーム |
| ジャンプ / 泳いで上がる | `Space` | ゲーム |
| しゃがむ | `ShiftLeft` | ゲーム |
| 走る | `ControlLeft`（ダブルタップ W でも可） | ゲーム |
| 掘る・攻撃 | マウス左（押し続け） | ゲーム |
| 置く・使う・食べる・開く | マウス右 | ゲーム |
| 中クリックで選ぶ | マウス中 | ゲーム（クリエイティブ） |
| ホットバー | `Digit1`〜`Digit9`、ホイール | ゲーム |
| 持ち物 | `KeyE` | ゲーム / 持ち物・作業 UI（閉じる） |
| 捨てる | `KeyQ`（Ctrl+Q でスタックごと） | ゲーム / スロット上 |
| 持ち替え（オフハンド） | `KeyF` | ゲーム |
| チャット | `KeyT`、`Slash`（`/` を入力した状態で開く） | ゲーム（マルチ） |
| 参加者一覧 | `Tab`（押している間） | ゲーム（マルチ） |
| 視点切替 | `F5` | ゲーム |
| スクリーンショット | `F2` | 全文脈 |
| 遊び方 | `KeyH` | ゲーム / タイトル |
| HUD を隠す（スクリーンショット用。バニラと同じ） | `F1` | ゲーム |
| デバッグ情報 | `F3` | ゲーム |
| 一時停止 / 戻る | `Escape` | 全文脈（§3.2 の優先順位） |

- **ゲーム中の判定は `event.code`**（配列に依存しない）。**表示は配列に合わせる**: `navigator.keyboard?.getLayoutMap()` があれば実際の文字、なければ `code` から作った表記（`KeyW` → `W`）。
- `F1`〜`F12` と `Tab` はゲーム中 `preventDefault()` する（ブラウザのヘルプ・フォーカス移動を防ぐ）。**UI が開いているときの `Tab` は防がない**（フォーカス移動に使う）。
- `Ctrl+W` などブラウザのショートカットは奪えない。プレイ中に `Ctrl` を走るに使うと `Ctrl+W` でタブが閉じる事故があるため、`beforeunload` の確認（§11）で救う。
- キーの割り当て変更は mc-kernel の `rebindKey` / `unbindKey`、表示と操作は mx-ui（ownership-map 2）。重複は**保存してよいが無効扱い**にし、橙で示す（S12）。

### 4.2 スロット操作（持ち物・全作業 UI 共通）

| 操作 | マウス | キーボード代替 |
|---|---|---|
| 持つ / 置く / 入れ替え | 左クリック | フォーカスして `Enter` |
| 半分持つ / 1 つ置く | 右クリック | `Shift+Enter` |
| 反対側へまとめて移動 | `Shift+左クリック` | `Shift+Space` |
| 同じ物を集める | ダブルクリック | `Ctrl+Enter` |
| ホットバーと入れ替え | スロットの上で `1`〜`9` | 同じ |
| 捨てる | スロットの上で `Q` / パネル外にドロップ | `Q` |
| ドラッグで均等に配る | 左ドラッグ | なし（任意機能） |
| スロット間の移動 | — | 矢印キー（グリッドの 2 次元移動。端で次の領域へ） |

- カーソルに持っているアイテムは常にマウス位置（キーボード操作時はフォーカス中スロットの右下）に描く。
- **ツールチップ**: フォーカスまたはホバー 300ms 後に表示。表示名（ja/en）・個数・耐久・付与効果・用途 1 行。内部 ID は出さない。

### 4.3 ゲームパッド（mc-render `gamepad-input`）

標準マッピング（`Gamepad.mapping === 'standard'`）だけを対象にする。左スティック移動、右スティック視点、RT 掘る、LT 使う、A ジャンプ、B しゃがむ、X 持ち物、Y 持ち替え、LB/RB ホットバー、Start 一時停止、Back 参加者一覧。UI では十字キー / 左スティックでフォーカス移動、A 決定、B 戻る（= Esc）。ゲームパッドが繋がったら、S06 のキー表示を**ボタン表示に切り替える**。

### 4.4 タッチ（S29。参照外の拡張）

`matchMedia('(pointer: coarse)')` かつ物理キーボード入力が 1 度もないときにタッチ配置を使う。詳細は S29。

---

## 5. テキスト入力（全画面共通）

- `keydown` で `event.isComposing || event.keyCode === 229` のときは **Enter・Esc をゲームに渡さない**（IME 変換の確定・取り消し）。
- テキスト入力にフォーカスがある間は、ゲーム操作のキー（WASD、E、数字）を一切処理しない。
- ワールド名: 1〜32 文字、前後の空白を除く、改行禁止。重複名は許すが一覧で区別できるよう作成日時を出す。
- 表示名（マルチ）: 3〜16 文字。使える文字はサーバが決め、拒否理由をそのまま表示する。
- チャット: 最大 256 文字（UTF-16 ではなく**書記素**で数える。`Intl.Segmenter`）。
- 金床の名前: 最大 50 書記素。
- 貼り付けは許可。制御文字は除去。

---

## 6. 時間と性能の予算

| 項目 | 値 | 根拠 |
|---|---|---|
| 進捗表示の初出 | ≤ 500 ms（操作から） | UX#2 |
| 一時停止の反映 | ≤ 1 フレーム | UX#4 |
| 命中フィードバック（照準・音） | ≤ 100 ms | UX#11 |
| 保存失敗の通知 | ≤ 10 s | UX#12 |
| 日没警告 | 敵が湧ける時刻の ≥ 30 s 前 | UX#7 |
| ツールチップの遅延 | 300 ms | — |
| トースト表示時間 | 5 s（同時 3 件まで、古い順に消える。ホバー中は止める） | — |
| 字幕の表示時間 | `CAPTION_LIFETIME_SECS`（mc-audio の定数に従う） | ownership-map |
| 死亡画面のボタン無効時間 | 1000 ms | 誤操作防止 |
| HUD の DOM 更新 | 値が変わったときだけ。毎フレームの再描画禁止 | DoD-5 |
| UI の DOM 要素数 | HUD 常時 ≤ 150、作業 UI を開いても ≤ 600 | 低性能端末 |

- HUD は `ui:hud-sync` で**差分だけ**を DOM に書く。`innerHTML` の全置換をしない。
- アニメーションは `transform` と `opacity` だけ。「動きを減らす」が有効なら全部止める（§10）。

---

## 7. デザイントークン

すべての色・寸法は CSS 変数で持ち、mx-ui の 1 ファイル（`mx-ui/src/application/tokens.css` 新設）に置く。画面ごとに色を書かない。

```css
:root {
  /* 地 */
  --ui-ink: #0A0B0E;          /* 枠線・影 */
  --ui-bg: #12141A;           /* スロット・入力欄の地 */
  --ui-panel: #1C1F26;        /* パネル */
  --ui-panel-raised: #2A2F3A; /* 副ボタン */
  --ui-line: #3A404D;         /* パネルの内枠 */
  --ui-line-strong: #4A5160;
  --ui-scrim: rgba(8, 10, 14, 0.62);

  /* 文字 */
  --ui-text: #F2EFE6;
  --ui-text-muted: #C9CDD4;   /* パネル上 10.3:1 */
  --ui-text-subtle: #A9AEB8;  /* パネル上 7.4:1 — これより暗い灰色の文字は使わない */

  /* 意味 */
  --ui-accent: #6CC24A;       /* 主ボタン。上の文字は --ui-ink（8.9:1） */
  --ui-accent-text: #8FD16E;  /* 暗い地の上の緑文字 */
  --ui-warn: #F2A93B;         /* 注意・フォーカス枠。上の文字は --ui-ink */
  --ui-warn-text: #F6C77A;
  --ui-danger: #FF6B5E;       /* パネル上 5.9:1 */
  --ui-danger-text: #FF8A80;
  --ui-focus: #F2A93B;

  /* 検証 UI 専用（ゲーム UI で使わない） */
  --qa-bg: #0A1422; --qa-panel: #0E1C2E; --qa-line: #2A3A52;
  --qa-accent: #5AA9FF; --qa-text: #E6EDF7; --qa-text-muted: #9FB3CC;

  /* 形 */
  --ui-border: 2px;
  --ui-radius: 0;             /* 角丸は使わない */
  --ui-bevel-primary: inset 0 -5px 0 #3F8A2A, inset 0 2px 0 #9BE07A;
  --ui-bevel-secondary: inset 0 -4px 0 #1A1D24, inset 0 2px 0 #4A5160;

  /* 余白（4 の倍数） */
  --ui-space-1: 4px; --ui-space-2: 8px; --ui-space-3: 12px; --ui-space-4: 16px;
  --ui-space-5: 20px; --ui-space-6: 24px; --ui-space-8: 32px;

  /* 寸法 */
  --ui-hit-min: 44px;         /* すべての押せる物の最小 */
  --ui-slot: 48px;            /* 作業 UI のスロット */
  --ui-slot-hud: 56px;        /* ホットバー */
  --ui-scale: 1;              /* 設定の UI サイズ: 0.85 / 1 / 1.2 / 1.4 */
}
```

### 7.1 文字

| 用途 | 書体 | 大きさ |
|---|---|---|
| 見出し・ボタン・数量 | `DotGothic16`（Google Fonts。日本語対応のドット書体）、代替 `monospace` | 18〜72px |
| 本文・説明 | `Noto Sans JP` 400/700、代替 `Hiragino Sans, sans-serif` | 13〜18px（**12px 未満禁止**） |
| 数値・キー・検証 UI | `JetBrains Mono` 400/600 | 11〜14px |

- 書体はホストに同梱する（オフラインでも表示できるよう `mc-host-web/public/fonts/`。Google Fonts の CDN に依存しない）。ライセンスは OFL を `licenses/` に記録（D6）。
- 数量の影: `text-shadow: 1px 1px 0 var(--ui-ink)`。

### 7.2 拡大・画面サイズ

- 設計の基準は **1280×720**。UI は DOM で、`--ui-scale` を掛ける。
- 自動の既定値: `min(innerWidth / 1280, innerHeight / 720)` を 0.85〜1.4 に丸め、利用者の設定があればそれを優先。
- 幅 < 960px: ダイアログは幅 100%（左右 16px）、2 列の配置は 1 列に。
- 高さ < 600px: 作業 UI は持ち物グリッドを折りたたみ、ホットバーだけ出す（展開ボタンあり）。
- `devicePixelRatio` に合わせてアイコンは `image-rendering: pixelated` で拡大する（ぼかさない）。

---

## 8. 部品（mx-ui に共通部品として作る）

| 部品 | 中身 | 必須の属性 | testid |
|---|---|---|---|
| `Button(primary|secondary|danger|ghost)` | 高さ ≥ 48（主は 56〜76）、キー表示をボタン内に置ける | 本物の `<button>` か `<a href>` | `btn-<画面>-<名前>` |
| `KeyCap` | 現在の割り当てを表示（固定文字列にしない） | `aria-hidden`（ラベル側に文で書く） | — |
| `Panel` | 2px 枠 + 内枠 2px | ダイアログなら `role="dialog"` `aria-labelledby` | `panel-<画面>` |
| `Slot` | 48 / 56px。アイコン・個数・耐久バー・選択枠 | `aria-label="<表示名> <個数>個"`、空なら「空きスロット」 | `slot-<領域>-<index>` |
| `ItemIcon` | 16×16 原画を整数倍。`image-rendering: pixelated` | `aria-hidden` | — |
| `ProgressBar` / `ProgressSteps` | 段階名と状態（待機・実行中・完了・失敗） | `role="progressbar"` + `aria-valuenow`、段階は `<ol>` | `progress-<画面>` |
| `Toggle` | 64×32 | `role="switch"` `aria-checked` | `toggle-<設定キー>` |
| `Slider` | `<input type=range>` + 値表示 | `<label for>` | `slider-<設定キー>` |
| `Segmented` | 2〜5 択 | `role="radiogroup"` / `role="radio"` | `seg-<設定キー>` |
| `Toast` | 右上に最大 3 件 | `role="status"`（失敗系は `role="alert"`） | `toast-<種類>` |
| `ConfirmDialog` | 理由・失うもの・代替手段・決定 | `role="alertdialog"`、初期フォーカスは**安全な側**のボタン | `dialog-<名前>` |
| `Tooltip` | 300ms 遅延 | 対象に `aria-describedby` | `tooltip` |
| `ReasonText` | 無効な理由 | 無効要素の `aria-describedby` 先 | — |

ボタンの見た目は 4 種類だけ。**緑は 1 画面に 1 つ**（主ボタン）。

---

## 9. 文言と多言語（D10, D13）

- **全キーの ja / en は [90-strings.md](./90-strings.md) が正**（画面ごとの節の文言表は抜粋）。文言はすべてキーで引く。キーは `<画面>.<要素>`（例: `title.newWorld`, `pause.resumeHint`）。ja / en の 2 言語を同時に用意し、片方が欠けたらビルドを落とす（mx-ui のテスト）。
- アイテム・ブロック・敵・バイオームの表示名は **mc-kernel の名前表**（D10）から引く。UI に名前を書かない。
- 数値: `Intl.NumberFormat(locale)`。時刻: `Intl.DateTimeFormat`（ゲーム内時刻は「1日目 13:20」、相対時刻は `Intl.RelativeTimeFormat`）。
- 座標は `X 112 · Y 64 · Z −40`（負号は U+2212、等幅）。
- 文の組み立てで語順を仮定しない（`{count}個` のようにテンプレートで渡す）。
- 言語を変えても**要素の位置を変えない**（英語の方が長い。ボタン幅は英語で決める）。
- ゲーム名は「ツミキの大地 / Tsumiki Lands」（70 §Q1）。`app.title` キー 1 か所から引く。タブのタイトル・canvas の `aria-label` にも同じキーを使う（D16: 「Minecraft」を含めない）。

---

## 10. アクセシビリティ

| 項目 | 決まり |
|---|---|
| フォーカス | ダイアログを開いたら最初の操作要素（確認ダイアログは安全側）へ。閉じたら開いた要素へ戻す。ダイアログ内でフォーカスを閉じ込める |
| フォーカス表示 | `outline: 3px solid var(--ui-focus); outline-offset: 2px`。`:focus-visible` のときだけ |
| 名前 | アイコンだけのボタンに `aria-label`。体力・満腹度は行に `role="group"` と「体力 17 / 20」（既存の `ICON_ROW_LABEL` に合わせる） |
| 読み上げ | トーストは `role="status"`、保存失敗・切断・死亡は `role="alert"`。HUD の数値の変化は読み上げない（うるさい）。体力 ≤ 4 になった瞬間だけ「体力が少なくなっています」を 1 回 |
| コントラスト | 本文 4.5:1 以上、24px 以上の文字は 3:1 以上。§7 のトークン以外の色を文字に使わない |
| 色だけに頼らない | 状態は色＋形＋文（例: 不合格は赤＋「不合格」、材料不足は点線枠＋理由文） |
| 動きを減らす | `prefers-reduced-motion` を既定値にし、設定で上書き。画面の揺れ・被ダメージの傾き・UI のアニメーション・トーストのスライドを止める |
| 点滅を抑える | 雷・爆発の閃光を 3 Hz 未満・弱める |
| 色覚の補正 | なし / 1 型 / 2 型 / 3 型。描画後処理（mc-render `post-processing`）でかける。UI のトークンは補正前でも区別できる組み合わせにしてある（青と橙） |
| 字幕 | 既定で**オン**。方向（◂ ▸ ·）と内容。最大表示数は mc-audio の `MAX_VISIBLE_CAPTIONS` |
| UI サイズ | 4 段階。§7.2 |
| 時間制限 | 死亡画面の回収期限など、時間制限は必ず残り時間を文字で出す |

---

## 11. ブラウザ固有の注意（mc-host-web）

| 項目 | 対応 |
|---|---|
| ポインタロック | §3.4 |
| 音声の自動再生制限 | 「クリックして開始」（S04）・タイトルの最初のクリックで `AudioContext.resume()`。タイトル BGM は最初の操作まで鳴らさない（「クリックで音が出ます」を右下に小さく） |
| `visibilitychange` | hidden でシングルは一時停止、音を 0 にフェード。visible で自動再開しない（クリック待ち） |
| `beforeunload` | 未保存の変更がある（最後の保存以降に変更あり、または S13 実行中）ときだけ確認を出す |
| 同じワールドを複数タブで開く | S03 では、ほかのタブが開いているワールドを `navigator.locks.query()` で調べ、行に「別のタブで開かれています」を出して S04 に進ませない。ワールドの URL を直接開いたときも含め、始める前に `navigator.locks.request('world:<WorldId>', { signal: AbortSignal.timeout(3_000) }, …)` でロックを取る。再読み込みの直後は前のページのロックが残っていることがあるので、最大 3 秒待つ。3 秒で取れなければ、ゲームを始めずに S01 へ戻し、同じ文言を出す。ロックの名前に付ける接頭辞は [85](./85-github-pages.md) §3 |
| 保存の永続化 | 初めてワールドを作ったときに `navigator.storage.persist()` を 1 回要求。拒否されたら S03 の容量表示の横に「ブラウザが容量不足のとき消される可能性があります」 |
| 保存容量 | `navigator.storage.estimate()` を S03 に表示。残りが 10% 未満なら S14 と同じ橙で予告 |
| WebGL のコンテキスト喪失 | `webglcontextlost` → シングルは一時停止＋「画面を復元しています」、`webglcontextrestored` で再構築。復元できなければ S30 `crash` |
| WebGL2 なし | S30 `webgl` |
| プライベートブラウズ / IndexedDB 拒否 | S30 `storage`（遊べるが保存されない） |
| 高リフレッシュレート | UI のアニメーションは時間基準（フレーム数基準にしない） |
| 全画面 | 任意（設定の「画面」に「全画面」トグル）。全画面の解除でもポインタ解除と同じ扱い |
| 新しい版の配信 | Service Worker は使わない（70 §Q8）。タイトル表示中に `version.json` を `cache: 'no-store'` で 10 分ごとに比べ、新しければ S30 `outdated`。遅れて読むファイルが 404 なら S30 `updated`（85 §4） |
| 配信元（GitHub Pages） | 応答ヘッダを付けられない → cross-origin isolation なし（SharedArrayBuffer を使わない、時計の精度 0.1〜1 ms）、CSP は meta、`base` は `/mc-host-web/`、iframe の中では始めない（[85](./85-github-pages.md)） |
| クリップボード | 座標・アドレスのコピーは `navigator.clipboard.writeText`。失敗したら選択状態にして「Ctrl+C でコピー」 |

---

## 12. 保存するもの

> **名前空間**: 下の保存先はすべて `STORAGE_NAMESPACE`（本番 `tsumiki-lands`、QA `tsumiki-lands-qa`）で区切る。GitHub Pages の origin を nerima-games の他のページと共有するため（[85 §3](./85-github-pages.md#3-保存の名前空間同じ-origin-を他のページと共有するため)）。

| 何を | どこに | いつ | 版 |
|---|---|---|---|
| 設定（画面・音・操作・a11y・言語） | mc-sim の settings service → mc-save | 変更から 500ms 後（連続変更はまとめる） | `settings.v1` |
| ワールドの一覧情報（名前・モード・難易度・作成/最終日時・プレイ時間・サムネイル・終了処理の完了フラグ） | mc-save のワールド索引 | 作成時、終了処理の最後、自動保存のたび | 索引の版 |
| はじめの操作の完了状態 | 端末ごと（設定と同じ場所） | 5 つ揃ったとき | — |
| 目標（木のツルハシまで）の進行 | ワールドごと | 段階が進んだとき | — |
| 最後に開いたワールド | 端末ごと | 読み込み成功時 | — |

- **終了処理の完了フラグ**: Loading 成功時に `false`、S13 の 4 段階完了時に `true`。開くときに `false` なら S03 で「要確認」と復元の説明を出す。

---

## 13. マルチプレイでの差分（全画面）

| 画面 | 差分 |
|---|---|
| S04 | 段階に「サーバに接続」「ワールドを受信」が加わる |
| S06 | 右上に参加人数と応答時間（悪化時のみ強調） |
| S07 | 「メニュー」と表示、時間が止まらない注意、参加者、「参加用アドレスをコピー」、終了は「サーバから切断」 |
| S11 | 他のプレイヤーのチャットを読める（chat を重ねられる） |
| S13 | 保存段階なし |
| S18 | 人数待ち |
| S19 | このときだけ存在 |
| S12 | 「ゲーム」タブの難易度は主催者だけが変えられる（他の人は理由つき無効） |

---

## 14. DOM と testid の規約

- 画面の根: `data-screen="S01"`（ID はこの仕様と同じ）、オーバーレイの根: `data-overlay="inventory"`。
- testid: `data-testid="<種類>-<画面>-<名前>"`。種類は `btn` `slot` `toggle` `slider` `seg` `toast` `dialog` `progress` `text`。
- E2E は testid と**役割＋名前**（`getByRole('button', { name: … })`）の両方で掴めるようにする。文言で掴むテストは日本語と英語の両方で 1 回ずつ通す。
- canvas 要素: `data-testid="game-canvas"`、`aria-label` は `app.title` キーの値。

---

## 15. QA フック（`qa-api.ts` の名前空間）

mx-ui は名前空間 `ui` を登録する。**すべて読み取り専用**。状態を変えるコマンドは D15 によりビルドフラグ付きのときだけ、別名前空間 `ui.debug` で登録する。

| キー | 返すもの |
|---|---|
| `ui.overlayStack` | `UiOverlay['_tag'][]` |
| `ui.focusedTestId` | フォーカス中の要素の testid |
| `ui.visibleText` | 画面に見えている文字列の配列（UX#8 の走査と初心者の運転手用。F3 を除く） |
| `ui.toasts` | `{ kind, shownAtMs }[]` |
| `ui.lastScreenTimings` | `{ screen, firstPaintMs, readyMs }[]`（UX#2 の計測用） |
| `ui.onboarding` | `{ look, move, mine, inventory, pause }` の完了状態 |
| `ui.goal` | 目標の段階 |

compose は `buildQaRegistry` でマージするだけ（既存）。
