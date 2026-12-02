# キャンバスの付箋（ボードごと）

キャンバス上の付箋を書き出したもの。仕様書（docs/ux）と食い違ったら仕様書が正。

## 全体

> 実装仕様書: docs/ux/（README → 00-foundations → 10〜40 の画面仕様 → 70 決定 → 50 検証（すべて自動）→ 55 現状サイト → 80 性能 → 85 GitHub Pages で公開 → 90 文言 → 60 計画）
> 公開: https://nerima-games.github.io/mc-host-web/。現状サイト: https://nerima-games.github.io/mc-compose/。同じ origin を他のページと共有するので保存は tsumiki-lands で区切る
> 各画面のIDはこのキャンバスの S01〜S34 / 現状サイト V01〜V07（キャンバスは V01〜V04） と一致
> キャンバスは見た目と導線、仕様書は寸法・状態・イベント・文言キー・testid・テストを持つ。食い違ったら仕様書が正

## M01 ゲームの進行と検証できるか（`design/boards/M01-Progression.dc.html`・`design/png/M01-Progression.png`）

> M01 の読み方
> ・上 2 段が主導線 J1〜J16（DoD-4）。下が 54 行の残り
> ・各カード: 規則（参照・目標の数値）/ 画面 / 検証用ワールド / 判定
> ・検証できる = 画面の信号 + 読み取り専用の観測点 + 実入力で届く経路 + テストの 4 つがそろうこと（40 §1）

## S33 操作のフィードバック（`design/boards/S33-ActionFeedback.dc.html`・`design/png/S33-ActionFeedback.png`）

> 検証 — 操作のフィードバック（Tweaks の state で 10 種）
> 合格: 掛けない理由（G1）/ 長い採掘の輪 / 弓の引きと矢の数 / 盾の構えと 5 秒の使用不可（G13）/ 乗り物の降り方（G16）/ 走れない理由・衝撃吸収・ダメージの方向（G5）/ 釣りの字幕（G3）。どれも音が無くても画面だけで分かること

## S31 ホッパーとディスペンサー（`design/boards/S31-HopperDispenser.dc.html`・`design/png/S31-HopperDispenser.png`）

> 検証 R5 R7 — ホッパーとディスペンサー（G14）
> 合格: ホッパーは 1 個 0.4 秒で送る・信号で止まることが画面で分かる / ディスペンサーは信号ごとに 1 個。矢は撃つ・水は置く / 状態は F3 でも確認できる（F06 回路の机）

## S32 持っている道具の表示（`design/boards/S32-HeldItems.dc.html`・`design/png/S32-HeldItems.png`）

> 検証 — 持っている道具（G8。Tweaks の item）
> 合格: 地図は自分の位置と北 / コンパスは初期地点を指し、ネザー・エンドでは回る / 時計は昼夜 / 望遠鏡は押している間だけ拡大し HUD を隠す

## S34 動物（誘う・繁殖・子ども・毛刈り）（`design/boards/S34-Animals.dc.html`・`design/png/S34-Animals.png`）

> 検証 X1 G17 — 動物（Tweaks の state で 5 種）
> 入口: F02 動物の牧場
> 合格: 好物で付いてくる / 恋状態のハート 30 秒 / 繁殖できない理由と残り時間（5 分）/ 子どもが 20 分で大人（F3）/ 毛刈りで羊毛 1〜3、草を食べると戻る。観測 entity.animals.near() と一致

## S01 タイトル（`design/boards/S01-Title.dc.html`・`design/png/S01-Title.png`）

> 検証 UX#1 — 初回起動で迷わない
> 入口: 初回起動 / 終了処理の完了（TeardownCompleted）
> 出口: S02 新しいワールド・S03 ワールド一覧・S15 マルチプレイ・S12 設定
> 手順: 1) サイトデータを消してから開く 2) 何もクリックせず画面を見る 3) 1クリックで新しいワールドへ進めるか試す
> 合格: ゲーム名と「新しいワールド」が1クリック以内にある / IP・ポートなどネットワーク入力欄が1つも見えない / 2回目以降は「続きから」が最上位に出る

## S02 新しいワールド（`design/boards/S02-NewWorld.dc.html`・`design/png/S02-NewWorld.png`）

> 検証 — 作成は1画面・既定値のまま決定できる
> 入口: S01「新しいワールド」
> 出口: 「ワールドを作成」→ S04 / 「戻る」・Esc → S01
> 手順: 何も変更せず「ワールドを作成」を押す。次にシードを開いて閉じる
> 合格: 名前・モード・難易度に既定値が入っている / シードなど詳細は折りたたまれている / Enter で作成、Esc で戻れる

## S03 ワールド一覧（`design/boards/S03-Worlds.dc.html`・`design/png/S03-Worlds.png`）

> 検証 — 2つ目のワールドで壊れない（plan.md §3.8）
> 入口: S01「ワールド一覧」
> 出口: 行の「遊ぶ」→ S04 / 削除は確認ダイアログを経由
> 手順: ワールドAで遊ぶ → 保存して終了 → 一覧からBを開く → 再び終了 → Aを開く
> 合格: 最終プレイ日時・プレイ時間・モードが正しい / Aの位置と持ち物が復元される / 削除は名前の入力を求める

## S15 マルチプレイ（`design/boards/S15-Multiplayer.dc.html`・`design/png/S15-Multiplayer.png`）

> 検証 UX#1（後半）— ネットワーク入力はここだけ
> 入口: S01「マルチプレイ」
> 出口: 「参加」→ S04（接続 → ワールド受信）/ 失敗は理由つきでこの画面に留まる
> 手順: 不正なアドレス、停止中のサーバ、正常なサーバの順に試す
> 合格: 失敗理由が日本語で出て、入力値が消えない / 成功時はS04の進捗に「サーバに接続」段階が加わる

## S04 ロード中（`design/boards/S04-Loading.dc.html`・`design/png/S04-Loading.png`）

> 検証 UX#2 — 進捗が最初の地形まで途切れない
> 入口: S02 作成 / S03 遊ぶ / S15 参加（Session: Title → Loading）
> 出口: 地形描画完了 →「クリックして開始」→ S05 / 失敗・キャンセル → S13 終了処理（Loading → Unloading）
> 手順: 作成を押した瞬間から録画し、進捗表示までの時間と消える時刻を見る
> 合格: 500ms 以内に進捗が出る / 最初の地形が描かれるまで消えない / キャンセルしても直接タイトルへは飛ばず、終了処理を通る

## S05 はじめの操作（`design/boards/S05-FirstSteps.dc.html`・`design/png/S05-FirstSteps.png`）

> 検証 UX#3 — 入力前に5つの操作がすべて見える
> 入口: S04「クリックして開始」（Loading → InGame）
> 出口: 5つの操作をすべて行うとガイドが畳まれ S06 に
> 手順: 開始後、何も入力せずにスクリーンショットを撮る。次に1つずつ操作する
> 合格: 視点・移動・採掘・インベントリ・一時停止の5つが入力なしで見える / 実行した行にチェックが付く / 設定›ゲーム「再表示」で次回もう一度出る（H は S16 遊び方、F1 は HUD を隠す）

## S06 HUD（プレイ中）（`design/boards/S06-HUD.dc.html`・`design/png/S06-HUD.png`）

> 検証 UX#5 #6 #7 #11 — 画面の情報だけで遊べる
> 入口: S05 完了 / S07 再開 / 各UIを閉じる / S11 リスポーン
> 出口: Esc・フォーカス喪失 → S07 / E → S08 / 右クリック → B2 の各UI / HP 0 → S11
> 手順: 原木を長押し / 牛を叩く / 夕方まで待つ（Tweaks の scene で3状態を切替）
> 合格: ひびの段階表示と、破壊音・拾得音の字幕が出る / 命中から100ms以内に照準が反応し、命中音が鳴る / 敵が湧く30秒以上前に日没警告が出る / 次の目標（木のツルハシまで）が常に見える

## S14 保存失敗の通知（`design/boards/S14-SaveError.dc.html`・`design/png/S14-SaveError.png`）

> 検証 UX#12 — 保存失敗を見逃させない
> 入口: 自動保存の失敗（容量不足・権限拒否）。プレイは止めない
> 出口: 「もう一度保存」成功で緑の「保存しました」に変わり5秒で消える / 「ファイルに書き出す」
> 手順: テストのブラウザで IndexedDB の書き込みを失敗させる（ゲームの QA コマンドは使わない。Tweaks の state で3状態を切替）
> 合格: 失敗から10秒以内に日本語のメッセージ / 成功するまで消えない / 最後に保存できた時刻が出る

## S08 インベントリ（`design/boards/S08-Inventory.dc.html`・`design/png/S08-Inventory.png`）

> 検証 UX#5 #8 — 表示名だけ、IDは出さない
> 入口: S06 で E（サバイバル）。クリエイティブは S27
> 出口: E・Esc → S06（ポインタは自動で戻る）
> 手順: 原木→板材→棒の順にクラフトし、すべてのスロットを選ぶ
> 合格: 内部ID・snake_case がどこにも出ない / 作れるレシピが光り、足りない材料は数で示す / Shift+クリックで一括移動

## S09 作業台（`design/boards/S09-CraftingTable.dc.html`・`design/png/S09-CraftingTable.png`）

> 検証 UX#5 — 説明なしで木のツルハシまで10分以内
> 入口: 作業台を右クリック
> 出口: Esc → S06。完成品を取るとHUDの目標が進む
> 手順: 説明していない初心者に、画面の情報だけでツルハシを作ってもらう（レシピをクリックして挙動確認）
> 合格: 10分以内に完成 / レシピ帳から選ぶと材料が自動で並ぶ / 材料不足は名前と数で理由が出る

## S10 かまど（`design/boards/S10-Furnace.dc.html`・`design/png/S10-Furnace.png`）

> 検証 UX#10 — 牛 → 焼く → 食べると満腹度が上がる
> 入口: かまどを右クリック
> 出口: Esc → S06。焼けた肉は Shift+クリックで回収
> 手順: 牛肉と燃料を入れ、閉じても進むか確かめてから回収して食べる
> 合格: 燃料の残りと焼き上がりの進捗が両方見える / 閉じても進む / 食べると満腹度アイコンが即座に増える

## S17 チェスト（`design/boards/S17-Chest.dc.html`・`design/png/S17-Chest.png`）

> 検証 — チェスト
> 入口: チェストを右クリック（大きいチェストは 6×9）
> 出口: Esc・E → S06
> 合格: 使用数が見出しに出る / Shift+クリック・ダブルクリック・数字キー入れ替えが効く / 整理・同じ物をしまう・すべて取り出すが1操作 / マルチプレイで2人同時に開いても数が狂わない

## S27 クリエイティブの持ち物（`design/boards/S27-CreativeInventory.dc.html`・`design/png/S27-CreativeInventory.png`）

> 検証 — クリエイティブの持ち物（S08 と別画面）
> 入口: クリエイティブで E
> 合格: ひらがな・カタカナ・英語どれでも検索できる / 分類タブ / ゴミ箱 / 中クリックで世界から選ぶ / 内部IDを出さない（UX#8）

## S21 エンチャント台（`design/boards/S21-Enchanting.dc.html`・`design/png/S21-Enchanting.png`）

> 検証 — エンチャント台
> 合格: 3つの選択肢それぞれに「消費」と「必要」レベルが分けて出る / 押せない理由が出る / 本棚の数が出る / 付与後にレベルとラピスが正しく減る

## S22 金床（`design/boards/S22-Anvil.dc.html`・`design/png/S22-Anvil.png`）

> 検証 — 金床
> 合格: 費用と所持レベルが並んで出る / 40以上は「高すぎます」で無効 / 耐久の前後が見える / 名前変更だけでも使える / 金床の残り耐久が出る

## S23 醸造台（`design/boards/S23-Brewing.dc.html`・`design/png/S23-Brewing.png`）

> 検証 — 醸造台
> 合格: 燃料の残り回数と進捗が出る / 閉じても続く / 効果名と時間がツールチップに出る / 手引きで3段階が分かる

## S24 村人との取引（`design/boards/S24-Trading.dc.html`・`design/png/S24-Trading.png`）

> 検証 — 村人との取引
> 合格: 在庫・解放条件・足りない数が一覧に出る / 選ぶと自動で置かれる / Shift+クリックで可能な回数だけまとめて取引 / 職業とレベルが見出しに出る

## S18 ベッドで眠る（`design/boards/S18-Sleep.dc.html`・`design/png/S18-Sleep.png`）

> 検証 — 眠る（Tweaks の state で3状態）
> 合格: 5秒で朝（D14）/ 眠れない理由が出る（昼・敵・エンド）/ マルチでは人数が出る / リスポーン地点設定を知らせる / 「起きる」で中断

## S19 チャットと参加者（`design/boards/S19-Chat.dc.html`・`design/png/S19-Chat.png`）

> 検証 — チャット・参加者・切断（マルチのみ）
> 入口: T でチャット、Tab 長押しで参加者
> 合格: IME 変換中の Enter で送信しない / Esc で閉じても下書きが残る / 入退室・死亡・進捗がシステム色で出る / 切断時に自動再接続の回数が出る

## S20 デバッグ情報（F3）（`design/boards/S20-DebugF3.dc.html`・`design/png/S20-DebugF3.png`）

> 検証 — F3
> 合格: fps・p99・stage 別時間・チャンク・座標・セッション状態・保存状態が読める / 読み取り専用（状態を変えない）/ UX#8 の走査対象から除外（内部IDを出してよい唯一の画面）

## S28 HUDの通知と状態（`design/boards/S28-HudStates.dc.html`・`design/png/S28-HudStates.png`）

> 検証 — HUDの通知と状態
> 合格: 通知は右上に最大3つ・5秒 / ボス体力・倒れた場所の方角 / 効果の残り時間（毒は赤い縁）/ 低体力の赤い縁 / 息・防具 / クリエイティブでは体力系を出さない

## S25 次元の移動（`design/boards/S25-DimensionTravel.dc.html`・`design/png/S25-DimensionTravel.png`）

> 検証 — 次元の移動
> 注意: セッション状態は InGame のまま（Loading に戻らない）
> 合格: 進捗が出る / シングルでは時間停止・無敵 / 到着座標の換算が出る / 失敗時は元の場所に戻す

## S26 エンディング（`design/boards/S26-Ending.dc.html`・`design/png/S26-Ending.png`）

> 検証 DoD-4 — エンディング
> 合格: 竜を倒した後に1回だけ出る / 統計が出る / 「元の世界へ戻る」→ S25 → S06 / 文章は書き下ろし（既存作品の文を使わない）

## S07 一時停止（`design/boards/S07-Pause.dc.html`・`design/png/S07-Pause.png`）

> 検証 UX#4 — ポインタ解除で即停止（Session: InGame → Paused）
> 入口: Esc / ポインタロック解除 / タブ切替 / フォーカス喪失（持ち物などを開くための意図的な解除は除く）
> 出口: 画面クリック・「ゲームに戻る」→ S06 / 設定 → S12 / 遊び方 → S16 / 保存してタイトルへ → S13
> 合格: 1フレーム以内に止まる / 「クリックで再開」/ 再ロック失敗時に理由と再試行 / マルチでは時間が止まらない旨を表示（Tweaks で確認）

## S12 設定（`design/boards/S12-Settings.dc.html`・`design/png/S12-Settings.png`）

> 検証 — 変更はすぐ反映、再読み込み後も残る
> 入口: S01 設定 / S07 設定（Tweaks の openedFrom）
> 出口: 戻る・Esc → 呼び出し元
> 合格: 即時プレビュー・保存ボタンなし / 再読み込み後も残る / キーの重複は橙で示し、片方を変えるまで無効 / 言語を切り替えても項目の位置が変わらない / タイトルから開くと「ゲーム」タブがない

## S16 遊び方（`design/boards/S16-HowToPlay.dc.html`・`design/png/S16-HowToPlay.png`）

> 検証 — 遊び方
> 入口: S01・S07・H（F1 はバニラどおり HUD を隠す）
> 合格: キー表示が現在の割り当てと一致（設定で変えたら変わる）/ 「最初の夜まで」の6手順 / Esc で呼び出し元へ

## S11 死亡（`design/boards/S11-Death.dc.html`・`design/png/S11-Death.png`）

> 検証 UX#9 — 死因と座標を示し、持ち物を回収できる
> 入口: HP 0（セッションは InGame のまま。UIの状態）
> 出口: リスポーン → S06（倒れた場所の方角が S28 に出る）/ 保存してタイトルへ → S13
> 合格: 死因と座標 / 消えるまでの残り時間 / 1秒間はボタン無効（誤操作防止）/ 溶岩などで回収できない可能性を示す

## S13 保存して終了（`design/boards/S13-Quit.dc.html`・`design/png/S13-Quit.png`）

> 検証 — 終了処理は飛ばせない（Session: Unloading → Title）
> 入口: S07 / S11 / S04 のキャンセル・失敗 / S19 の切断
> 出口: 4段階完了 → S01 / 失敗 → 再試行・書き出して終了・保存せず終了（確認つき）
> 合格: 未保存の間はタブを閉じると確認が出る / 4段階の完了が見える / 2回目の読み込みで位置と持ち物が一致

## S30 起動できないとき・異常終了（`design/boards/S30-Errors.dc.html`・`design/png/S30-Errors.png`）

> 検証 — 起動できない・異常終了（Tweaks の kind で4種）
> 合格: WebGL2 なし / 保存不可（プライベート）/ 致命的エラー（強制的に Unloading → Title）/ 新しい版、のそれぞれで理由・対処・詳細コピーが出る / 黒画面や無言の停止がない

## S29 タッチ操作（スマホ横）（`design/boards/S29-Touch.dc.html`・`design/png/S29-Touch.png`）

> 検証 — タッチ（参照外の拡張。e2e/touch-controls）
> 合格: 安全領域に収まる / キーボードなしで持ち物・一時停止を操作できる / 右半分のドラッグで見回せる / ボタンは 44px 以上

## V01 現状サイト: 概要（DoD-1〜13）（`design/boards/V01-StatusOverview.dc.html`・`design/png/V01-StatusOverview.png`）

> 現状サイトの約束（55）
> ・URL: nerima-games.github.io/mc-compose/。ゲームの外。人は読むだけで、合否を変える操作は無い
> ・各リポジトリの CI が status/v1 の JSON と証拠（録画・撮影・録音）を出し、mc-compose が毎日と各ジョブの後に集めて描く
> ・判定は 5 種類: ✓ 合格 / ✕ 不合格 / ― 未実装 / ? 測れない / ◷ 古い（48 時間より前か、今の版でない）。古いは合格に数えない
> ・人が行うのは DoD-9 の承認だけ（GitHub の Environment release の承認ボタン。サイトの導線ではない）

## V02 現状サイト: 導線（UX 12・主導線・録画）（`design/boards/V02-StatusJourneys.dc.html`・`design/png/V02-StatusJourneys.png`）

> 導線（55 §5.2）
> ・UX#5 の初心者は「画面の文字と役割だけで遊ぶ運転手」。迷った目標と文言を出す
> ・DoD-4 は実入力の運転手がエンドまで通しで遊んだ録画。段階を押すとその時刻から再生
> ・テストのファイルと行へのリンク、前回の合格、状態変更 QA コマンドの回数（0 でなければ DoD-4 に数えない）

## V03 現状サイト: 画面（撮影・基準との差分）（`design/boards/V03-StatusScreens.dc.html`・`design/png/V03-StatusScreens.png`）

> 画面（55 §5.3）
> ・全画面 × 状態 × ja/en × 1280/844 を撮影。今 / 基準 / 差分を切り替え
> ・基準は mc-host-web の e2e/screens/__baseline__。見た目を変える PR は基準も更新し、PR のレビューが承認になる（DoD-13）
> ・a11y（axe）・文字のあふれ・内部 ID・要素数・模擬色覚の色差も同じ画面で

## V04 現状サイト: 性能（`design/boards/V04-PerfHistory.dc.html`・`design/png/V04-PerfHistory.png`）

> 性能（80 §12・55 §5.4）
> ・R1〜R6、P01〜P17、compose の C01〜C09。推移は依存の版が変わった回に点線
> ・ゲーム内の性能モニタ（旧 V03）は置かない。測るのは夜間・リリースのジョブ
> ・公開 URL の煙テストとタイトルまでの時間（P17）
