# 90 文言表 — 全画面の ja / en（確定）

この表が**画面に出るすべての文の正**である。各画面の節（10〜30）にある「文言（抜粋）」はここから写したもので、食い違ったらこの表が正。
アイテム・ブロック・敵・バイオーム・効果の**表示名**は mc-kernel の名前表（D10）が正で、ここには載せない。

## 0. 書き方の決まり

| 決まり | 例 |
|---|---|
| キーは `<画面>.<要素>[.<状態>]`。小文字のキャメルケース | `pause.resume`, `save.failed.title` |
| 差し込みは `{name}`。語順はテンプレートに任せる（00 §9） | `{name} は別のタブで開かれています` |
| 数は `Intl.NumberFormat`、時刻は `Intl.DateTimeFormat`、相対時刻は `Intl.RelativeTimeFormat` | `{relative}` = 「3 分前」「3 minutes ago」 |
| 残り時間は `m:ss`（1 時間以上は `h:mm:ss`）。`{mss}` と書く | `日没まで 0:45` |
| 英語の単数・複数は `.one` / `.other` を分ける（`Intl.PluralRules`）。日本語は `.other` だけ | `hud.feedback.cooldown` |
| 文末: ja は「。」で終える文と、終えない見出し・ボタンを分ける。en はボタンを Title Case、文を Sentence case | 「ゲームに戻る」/ Back to Game |
| 数値の規則（秒・倍率・個数）は**規則側の定数から差し込む**。表の数字はその既定値 | `{sleepSecs}` = 5 |
| 内部 ID（`minecraft:`・snake_case）を出さない（UX#8）。F3 は例外 | — |
| 「Minecraft」を出さない（D16） | — |

## 1. 共通

| キー | ja | en |
|---|---|---|
| `app.title` | ツミキの大地 | Tsumiki Lands |
| `app.titleShort` | ツミキの大地 | Tsumiki Lands |
| `app.version` | 版 {version} | Version {version} |
| `common.back` | 戻る | Back |
| `common.close` | 閉じる | Close |
| `common.cancel` | キャンセル | Cancel |
| `common.ok` | OK | OK |
| `common.retry` | もう一度試す | Try Again |
| `common.details` | くわしく | Details |
| `common.technicalDetails` | 技術的な詳細 | Technical details |
| `common.copy` | コピー | Copy |
| `common.copied` | コピーしました | Copied |
| `common.toTitle` | タイトルへ | Back to Title |
| `common.saved` | ✓ 保存済み | ✓ Saved |
| `common.saveFailed` | 保存できませんでした | Couldn't save |
| `common.on` | オン | On |
| `common.off` | オフ | Off |
| `common.resetTab` | このタブを初期設定に戻す | Reset This Tab |
| `common.pressKey` | キーを押す… | Press a key… |
| `common.emptySlot` | 空きスロット | Empty slot |
| `common.slot` | {name} {count}個 | {name}, {count} |
| `common.search` | 検索 | Search |
| `common.noResults` | 見つかりません | No results |
| `common.loading` | 読み込んでいます… | Loading… |
| `common.keyHintEsc` | Esc 戻る · Tab 項目を移動 | Esc Back · Tab Next item |
| `common.modeSurvival` | サバイバル | Survival |
| `common.modeCreative` | クリエイティブ | Creative |
| `common.diffPeaceful` | ピース | Peaceful |
| `common.diffEasy` | イージー | Easy |
| `common.diffNormal` | ノーマル | Normal |
| `common.diffHard` | ハード | Hard |
| `common.dayTime` | {day}日目 {time} | Day {day}, {time} |
| `common.coords` | X {x} · Y {y} · Z {z} | X {x} · Y {y} · Z {z} |
| `common.copyCoords` | 座標をコピー | Copy Coordinates |
| `common.dirLeft` / `.dirRight` / `.dirFront` | ◂ / ▸ / · | ◂ / ▸ / · |
| `common.dimOverworld` | 元の世界 | the Overworld |
| `common.dimNether` | ネザー | the Nether |
| `common.dimEnd` | エンド | the End |

## 2. S01 タイトル

| キー | ja | en |
|---|---|---|
| `title.tagline` | 掘って、作って、夜を越える。 | Dig, build, survive the night. |
| `title.newWorld` | 新しいワールド | New World |
| `title.newWorldSub` | サバイバル · ノーマル · すぐに始まります | Survival · Normal · Starts right away |
| `title.continue` | 続きから | Continue |
| `title.continueRecover` | 続きから（復元） | Continue (Recover) |
| `title.continueSub` | {name} · {mode} · 最終プレイ {relative} | {name} · {mode} · Played {relative} |
| `title.recoverSub` | 前回の終了が完了していません | The last session didn't close properly |
| `title.worlds` | ワールド一覧 | Worlds |
| `title.multiplayer` | マルチプレイ | Multiplayer |
| `title.settings` | 設定 | Settings |
| `title.howToPlay` | 遊び方 | How to Play |
| `title.storageNote` | セーブはこのブラウザに保存されます | Saves are stored in this browser |
| `title.audioHint` | クリックで音が出ます | Click to enable sound |
| `title.lockedElsewhere` | {name} は別のタブで開かれています | {name} is open in another tab |
| `title.keys` | Enter で決定 · ↑↓ で選択 | Enter to select · ↑↓ to move |
| `title.lastCrash` | 前回は「{stage}」で止まりました。描画距離を下げて試してください。 | Last time the game stopped at "{stage}". Try a lower render distance. |
| `title.language` | 日本語 · English | 日本語 · English |
| `title.moved` | このゲームは {url} に移りました。ここのワールドは「ワールド一覧 › ファイルに書き出す」で保存し、新しい場所で読み込んでください。 | This game has moved to {url}. Export your worlds from Worlds › Export to File, then import them there. |

> `title.newWorldSub` の難易度は `common.diffNormal`（「ノーマル」）に揃えた（以前の「ふつう」は S02 の表記と違っていた）。

## 3. S02 新しいワールド

| キー | ja | en |
|---|---|---|
| `create.title` | 新しいワールド | New World |
| `create.name` | ワールド名 | World name |
| `create.nameDefault` | 新しいワールド | New World |
| `create.nameDefaultN` | 新しいワールド ({n}) | New World ({n}) |
| `create.nameEmpty` | ワールド名を入れてください | Enter a world name |
| `create.nameTooLong` | 32 文字までです | Up to 32 characters |
| `create.mode` | ゲームモード | Game mode |
| `create.mode.survival` | サバイバル | Survival |
| `create.mode.survivalDesc` | 資源を集め、空腹と夜の敵に備える | Gather resources, stay fed, survive the night |
| `create.mode.creative` | クリエイティブ | Creative |
| `create.mode.creativeDesc` | すべてのブロックを無制限に使える。敵は襲わない | Unlimited blocks. Mobs won't attack |
| `create.difficulty` | 難易度 | Difficulty |
| `create.diff.peaceful` | ピース: 敵は出ず、空腹で体力は減りません。 | Peaceful: no hostile mobs, no hunger damage. |
| `create.diff.easy` | イージー: 敵のダメージが少なく、出現数も少なめです。 | Easy: mobs deal less damage and appear less often. |
| `create.diff.normal` | ノーマル: 最初の夜は開始から約{firstNightMin}分後。日没{warnSecs}秒前に警告します。 | Normal: first night in about {firstNightMin} minutes. You'll be warned {warnSecs} s before dusk. |
| `create.diff.hard` | ハード: 敵のダメージ{hardMul}倍。空腹で体力が尽きることがあります。 | Hard: {hardMul}× mob damage. Hunger can be fatal. |
| `create.diff.creativeNote` | クリエイティブでは敵は襲ってきません | Mobs won't attack in Creative |
| `create.advanced` | 詳細設定（シード・ワールドタイプ・ボーナスチェスト） | More options (seed, world type, bonus chest) |
| `create.seed` | シード | Seed |
| `create.seedHint` | 空欄でランダム | Blank for random |
| `create.worldType` | ワールドタイプ | World type |
| `create.worldType.default` | 標準 | Default |
| `create.worldType.flat` | 平坦 | Flat |
| `create.bonusChest` | ボーナスチェスト | Bonus chest |
| `create.bonusChestDesc` | 最初の場所の近くに、道具と食べ物の入ったチェストを置きます | Places a chest with tools and food near the start |
| `create.submit` | ワールドを作成 | Create World |
| `create.cancel` | キャンセル | Cancel |

## 4. S03 ワールド一覧

| キー | ja | en |
|---|---|---|
| `worlds.title` | ワールド一覧 | Worlds |
| `worlds.new` | 新しいワールド | New World |
| `worlds.import` | ファイルから読み込む | Import from File |
| `worlds.search` | 名前で探す | Search by name |
| `worlds.rowDesc` | {mode} · {difficulty} · プレイ {playTime} · 最終プレイ {relative} · {days}日目 | {mode} · {difficulty} · Played {playTime} · Last played {relative} · Day {days} |
| `worlds.play` | 遊ぶ | Play |
| `worlds.lastPlayed` | 最後に遊んだ | Last played |
| `worlds.needsRecovery` | 要確認 | Check |
| `worlds.needsRecoveryDesc` | 前回の終了処理が完了していません。開くと最後の保存から復元します（失われる可能性: 最大 5 秒分）。 | The last session didn't close properly. Opening restores the last save (up to 5 seconds may be lost). |
| `worlds.recoverPlay` | 復元して遊ぶ | Recover and Play |
| `worlds.inUse` | 別のタブで開かれています | Open in another tab |
| `worlds.tooNew` | この版では開けません（作成: v{x}） | Can't open in this version (made in v{x}) |
| `worlds.old` | 開くと新しい形式に変換します。変換前に自動で書き出します。 | Opening converts it to the new format. A backup file is exported first. |
| `worlds.convertPlay` | 変換して遊ぶ | Convert and Play |
| `worlds.more` | その他 | More |
| `worlds.rename` | 名前を変える | Rename |
| `worlds.duplicate` | 複製 | Duplicate |
| `worlds.duplicateName` | {name} のコピー | Copy of {name} |
| `worlds.export` | ファイルに書き出す | Export to File |
| `worlds.exported` | 書き出しました（{file}） | Exported ({file}) |
| `worlds.delete` | 削除… | Delete… |
| `worlds.deleteTitle` | 「{name}」を削除しますか？ | Delete "{name}"? |
| `worlds.deleteBody` | {playTime} の進行が消え、元に戻せません。残したい場合は先に「書き出す」でファイルに保存してください。 | {playTime} of progress will be erased and can't be undone. To keep it, export it to a file first. |
| `worlds.deleteConfirmLabel` | 確認のためワールド名を入力 | Type the world name to confirm |
| `worlds.deleteExport` | 書き出す | Export |
| `worlds.deleteCancel` | やめる | Keep It |
| `worlds.deleteConfirm` | 削除する | Delete |
| `worlds.empty` | まだワールドがありません | No worlds yet |
| `worlds.storage` | 保存容量 {used} / {total}（{pct}%） | Storage {used} / {total} ({pct}%) |
| `worlds.storageOrigin` | このサイト全体の保存容量 {used} / {total}（{pct}%） | Storage for this whole site {used} / {total} ({pct}%) |
| `worlds.storageMine` | うちこのゲームのワールド {mine} | Used by this game's worlds: {mine} |
| `worlds.storageLow` | 保存容量の残りが少なくなっています。使わないワールドを書き出してから削除してください。 | Storage is running low. Export and delete worlds you don't need. |
| `worlds.persistDenied` | ブラウザが容量不足のときにセーブを消す可能性があります。大切なワールドは書き出してください。 | The browser may delete saves when space runs low. Export worlds you care about. |
| `worlds.importFailed` | このファイルは読み込めません（{reason}） | Couldn't import this file ({reason}) |
| `worlds.importReason.notWorld` | ワールドのファイルではありません | Not a world file |
| `worlds.importReason.tooNew` | 新しい版で作られています | Made in a newer version |
| `worlds.importReason.broken` | ファイルが壊れています | The file is damaged |

## 5. S15 マルチプレイ

| キー | ja | en |
|---|---|---|
| `mp.title` | マルチプレイ | Multiplayer |
| `mp.address` | サーバのアドレス | Server address |
| `mp.addressHint` | 例: play.example.net:25565 | e.g. play.example.net:25565 |
| `mp.displayName` | 表示名 | Display name |
| `mp.displayNameRule` | 3〜16 文字 | 3–16 characters |
| `mp.join` | 参加する | Join |
| `mp.joinAgain` | もう一度参加 | Join Again |
| `mp.recent` | 最近のサーバ | Recent servers |
| `mp.recentRow` | {name} · {address} · {players}/{max} 人 · {ping} ms | {name} · {address} · {players}/{max} players · {ping} ms |
| `mp.noResponse` | 応答なし | No response |
| `mp.versionDiffers` | バージョンが異なります（サーバ {server} / この版 {client}） | Version differs (server {server} / this {client}) |
| `mp.step.connect` | サーバに接続 | Connect to server |
| `mp.step.version` | バージョン確認 | Check version |
| `mp.step.receive` | ワールドを受信 | Receive world |
| `mp.fail.timeout` | サーバに接続できませんでした（{secs}秒間応答なし）。アドレスの綴りと、サーバが起動しているかを主催者に確認してください。 | Couldn't connect ({secs} s without a response). Check the address and ask the host if the server is running. |
| `mp.fail.notFound` | サーバが見つかりません。アドレスを確認してください。 | Server not found. Check the address. |
| `mp.fail.protocol` | バージョンが合いません（サーバ {server} / この版 {client}）。どちらかを更新してください。 | Version mismatch (server {server} / this {client}). One of them needs updating. |
| `mp.fail.name` | その表示名は使えません: {serverReason} | That name can't be used: {serverReason} |
| `mp.fail.full` | 満員です（{n}/{max}）。 | The server is full ({n}/{max}). |
| `mp.needServer` | マルチプレイには、主催者が用意したサーバのアドレスが必要です。 | Multiplayer needs the address of a server set up by the host. |
| `mp.fail.origin` | サーバがこのページからの参加を許可していません。主催者に確認してください。 | The server doesn't allow joining from this page. Ask the host. |
| `mp.fail.insecure` | このページからは暗号化されていない接続（ws://）を使えません。 | This page can't use unencrypted connections (ws://). |
| `mp.fail.detail` | {tag} · protocol {protocol} · 試行 {n} 回目 | {tag} · protocol {protocol} · attempt {n} |

## 6. S04 ロード中

| キー | ja | en |
|---|---|---|
| `loading.prepare` | ワールドを準備 | Preparing world |
| `loading.prepareDetail` | 保存データを確認しています | Checking saved data |
| `loading.generate` | 周りの地形を生成 | Generating terrain |
| `loading.mesh` | 地形の形を組み立て | Building terrain |
| `loading.render` | 最初の景色を描画 | Drawing the first view |
| `loading.connect` | サーバに接続 | Connecting to server |
| `loading.receive` | ワールドを受信 | Receiving world |
| `loading.chunks` | {done} / {total} チャンク | {done} / {total} chunks |
| `loading.clickToStart` | クリックして開始 | Click to Start |
| `loading.clickToStartSub` | マウスで見回せるよう、カーソルを画面に固定します（Esc で解除） | Locks the cursor so you can look around (Esc to release) |
| `loading.cancel` | キャンセルしてタイトルへ | Cancel and Return to Title |
| `loading.slow` | 時間がかかっています。描画距離を下げると速くなります | This is taking a while. A lower render distance loads faster |
| `loading.failed` | ワールドを開けませんでした（{stage}） | Couldn't open the world ({stage}) |
| `loading.tipFirst` | 木を長押しして原木を集めましょう。原木 → 板材 → 作業台 → 木のツルハシ、の順に作れます。 | Hold the mouse on a tree to collect logs. Logs → planks → crafting table → wooden pickaxe. |
| `loading.tip.1` | 夜は敵が出ます。日が沈む前に壁と屋根を作りましょう。 | Mobs come out at night. Build walls and a roof before sunset. |
| `loading.tip.2` | 石のツルハシがあれば鉄鉱石を掘れます。 | A stone pickaxe can mine iron ore. |
| `loading.tip.3` | かまどで生肉を焼くと、満腹度が多く回復します。 | Cook raw meat in a furnace to restore more hunger. |
| `loading.tip.4` | ベッドで眠るとリスポーン地点が変わります。 | Sleeping in a bed sets your respawn point. |
| `loading.tip.5` | F3 で座標や狙っているブロックの情報が見られます。 | Press F3 to see coordinates and the block you're looking at. |
| `loading.tip.6` | 走れるのは満腹度が {sprintMin} 以上のときだけです。 | You can only sprint with at least {sprintMin} hunger. |

## 7. S30 起動できないとき・異常終了

| キー | ja | en |
|---|---|---|
| `error.webgl.title` | このブラウザでは3D表示ができません | This browser can't show 3D graphics |
| `error.webgl.fix1` | ブラウザを最新の版に更新する | Update your browser to the latest version |
| `error.webgl.fix2` | ブラウザの設定で「ハードウェアアクセラレーション」をオンにする | Turn on hardware acceleration in your browser settings |
| `error.webgl.fix3` | Chrome・Edge・Firefox・Safari の最新版で開く | Open in the latest Chrome, Edge, Firefox, or Safari |
| `error.storage.title` | ワールドを保存できない状態です | Worlds can't be saved right now |
| `error.storage.body` | このタブを閉じると進行が消えます。プライベートブラウズを使っているか、ブラウザの設定でサイトの保存が止められています。 | Progress will be lost when you close this tab. You may be in private browsing, or site storage is blocked in your browser settings. |
| `error.storage.playAnyway` | 保存なしで遊ぶ | Play Without Saving |
| `error.storage.badge` | 保存されません | Not saving |
| `error.crash.title` | 問題が起きたため、ゲームを止めました | The game stopped because of a problem |
| `error.crash.body` | 最後の自動保存（{time}）までのデータは残っています。もう一度開くと、そこから再開できます。 | Everything up to the last autosave ({time}) is kept. Open the world again to continue from there. |
| `error.crash.copy` | 詳細をコピー | Copy Details |
| `error.outdated.title` | 新しい版があります | A new version is available |
| `error.outdated.body` | 保存データはそのまま使えます。 | Your saves will keep working. |
| `error.outdated.update` | 今すぐ更新 | Update Now |
| `error.outdated.later` | あとで | Later |
| `error.contextLost` | 画面を復元しています… | Restoring the display… |
| `error.software` | ソフトウェア描画で動いています。重いときは 設定 › 画面 で描画距離を下げてください。 | Running with software rendering. If it's slow, lower the render distance in Settings › Video. |
| `error.portrait` | 横向きにしてください | Please rotate to landscape |
| `error.updated.title` | 新しい版に入れ替わりました | The game was updated |
| `error.updated.body` | 続けるには読み込み直す必要があります。保存してから読み込み直します。 | You need to reload to continue. Your world will be saved first. |
| `error.updated.action` | 保存して読み込み直す | Save and Reload |
| `error.framed` | このページは直接開いてください（ほかのサイトの中では遊べません） | Please open this page directly (it can't be played inside another site) |
| `error.framedLink` | 新しいタブで開く | Open in a New Tab |
| `error.notFound.title` | ページが見つかりません | Page not found |
| `error.notFound.link` | ゲームのページへ | Go to the game |
| `credits.title` | スタッフとライセンス | Credits & Licenses |
| `credits.music` | 音楽: {title} — {composer}（{license}） | Music: {title} — {composer} ({license}) |
| `credits.sounds` | 効果音・環境音: {n} 個のファイル（出典とライセンスの一覧） | Sound effects and ambience: {n} files (sources and licenses) |
| `credits.hosting` | このゲームは GitHub Pages で配信しています。このゲームはプレイの記録を外部に送りません。ワールドと設定はこのブラウザの中だけに保存されます。 | This game is served by GitHub Pages. The game sends no play data anywhere; worlds and settings are stored only in this browser. |

## 8. S05 はじめの操作

| キー | ja | en |
|---|---|---|
| `onboarding.title` | はじめの操作 | Getting started |
| `onboarding.count` | {n} / 5 | {n} / 5 |
| `onboarding.look` / `.lookHow` | 見回す / マウスを動かす | Look around / Move the mouse |
| `onboarding.move` / `.moveHow` | 歩く / {keys} で移動、{jump} でジャンプ | Walk / {keys} to move, {jump} to jump |
| `onboarding.mine` / `.mineHow` | 掘る・叩く / 左ボタンを押し続ける | Mine & hit / Hold the left button |
| `onboarding.inventory` / `.inventoryHow` | 持ち物とクラフト / インベントリを開く | Inventory & crafting / Open your inventory |
| `onboarding.pause` / `.pauseHow` | 一時停止・設定 / メニューを開く | Pause & settings / Open the menu |
| `onboarding.footer` | 試した操作にはチェックが付きます。H で遊び方をいつでも開けます（F1 は HUD を隠す）。 | Each control gets a check once you try it. Press H for How to Play anytime (F1 hides the HUD). |
| `onboarding.done` | ばっちり！ | You've got it! |
| `onboarding.touch.look` / `.lookHow` | 見回す / 右半分をドラッグ | Look around / Drag on the right half |
| `onboarding.touch.move` / `.moveHow` | 歩く / 左下のスティック | Walk / Use the stick at bottom left |
| `onboarding.touch.mine` / `.mineHow` | 掘る・叩く / 右半分を長押し | Mine & hit / Press and hold on the right half |

## 9. S06 HUD・目標

| キー | ja | en |
|---|---|---|
| `hud.goal.heading` | 次の目標 | Next goal |
| `hud.goal.progress` | {n} / {total} | {n} / {total} |
| `hud.goal.done` | ✓ | ✓ |
| `hud.hint.inventory` | 持ち物 | Inventory |
| `hud.hint.pause` | 一時停止 | Pause |
| `hud.hint.help` | 遊び方 | How to Play |
| `hud.dusk.title` | 日没まで {mss} | Sunset in {mss} |
| `hud.dusk.body` | 暗くなると敵が出ます。屋根と壁で囲うか、ベッドで眠りましょう。 | Mobs come out in the dark. Build walls and a roof, or sleep in a bed. |
| `hud.hp` | 体力 {hp} / 20 | Health {hp} / 20 |
| `hud.hpAbsorb` | 体力 {hp} / 20 · 衝撃吸収 {n} | Health {hp} / 20 · Absorption {n} |
| `hud.food` | 満腹度 {food} / 20 | Hunger {food} / 20 |
| `hud.armor` | 防具 {armor} / 20 | Armor {armor} / 20 |
| `hud.air` | 息 {air} / 10 | Air {air} / 10 |
| `hud.level` | レベル {level} | Level {level} |
| `hud.fps` | {fps} fps | {fps} fps |
| `hud.notSaving` | 保存されません | Not saving |

目標（Q9）の文:

| キー | ja | en |
|---|---|---|
| `goal.1` | 木のツルハシを作る | Make a wooden pickaxe |
| `goal.1.1` / `.2` / `.3` / `.4` / `.5` | 原木を集める {n}/3 / 板材を作る / 作業台を作る / 作業台を置いて右クリックで開く / 棒とツルハシを作る | Collect logs {n}/3 / Make planks / Make a crafting table / Place it and right-click to open / Make sticks and a pickaxe |
| `goal.1.hint.1` / `.2` / `.3` / `.4` / `.5` | 木を長押し / E で持ち物を開く / 板材 4 枚 / 地面を見て右クリックで置く / レシピ帳で選ぶ | Hold on a tree / Press E for inventory / 4 planks / Look at the ground and right-click / Pick it in the recipe book |
| `goal.2` | 石の道具をそろえる | Get stone tools |
| `goal.2.1` / `.2` / `.3` / `.4` | 丸石を集める {n}/3 / 石のツルハシを作る / 石の剣を作る / かまどを作る | Collect cobblestone {n}/3 / Make a stone pickaxe / Make a stone sword / Make a furnace |
| `goal.3` | 食べ物を手に入れる | Find food |
| `goal.3.1` / `.2` / `.3` / `.4` | 動物を見つける / 生肉を手に入れる / かまどで焼く / 食べる（右ボタンを押し続ける） | Find an animal / Get raw meat / Cook it in a furnace / Eat it (hold the right button) |
| `goal.4` | 最初の夜を越す | Survive the first night |
| `goal.4.1` / `.2` / `.3` | たいまつを作る / 壁と屋根で囲うか、ベッドを作る / 朝を迎える | Make torches / Build a shelter or a bed / Make it to morning |
| `goal.5` | 鉄を手に入れる | Get iron |
| `goal.5.1` / `.2` / `.3` / `.4` | 鉄鉱石を掘る / かまどで焼く / 鉄のツルハシを作る / バケツを作る | Mine iron ore / Smelt it / Make an iron pickaxe / Make a bucket |
| `goal.6` | ダイヤと黒曜石 | Diamonds and obsidian |
| `goal.6.1` / `.2` / `.3` | ダイヤを集める {n}/3 / ダイヤのツルハシを作る / 黒曜石を集める {n}/10 | Collect diamonds {n}/3 / Make a diamond pickaxe / Collect obsidian {n}/10 |
| `goal.7` | ネザーへ | Into the Nether |
| `goal.7.1` / `.2` / `.3` | 黒曜石で門の枠を作る / 火打石と打ち金で火をつける / 門に入る | Build a portal frame / Light it with flint and steel / Step through |
| `goal.8` | ブレイズロッド | Blaze rods |
| `goal.8.1` / `.2` / `.3` | ネザー要塞を見つける / ブレイズを倒す / ブレイズロッドを集める {n}/6 | Find a Nether fortress / Defeat a blaze / Collect blaze rods {n}/6 |
| `goal.9` | エンダーアイ | Eyes of ender |
| `goal.9.1` / `.2` / `.3` | エンダーパールを集める {n}/12 / ブレイズパウダーを作る / エンダーアイを作る {n}/12 | Collect ender pearls {n}/12 / Make blaze powder / Make eyes of ender {n}/12 |
| `goal.10` | 要塞とエンドポータル | The stronghold |
| `goal.10.1` / `.2` / `.3` / `.4` | エンダーアイを投げて方向を見る / 要塞を見つける / 枠にアイをはめる {n}/12 / ポータルに入る | Throw an eye to find the way / Find the stronghold / Fill the frame {n}/12 / Enter the portal |
| `goal.11` | 竜を倒す | Defeat the dragon |
| `goal.11.1` / `.2` / `.3` | 塔の上のクリスタルを壊す {n}/{total} / 竜を倒す / 帰りの門に入る | Destroy the crystals {n}/{total} / Defeat the dragon / Enter the exit portal |
| `goal.bonusDone` | ボーナスチェストで済み | Done with the bonus chest |

## 10. 字幕（mc-audio のイベント → 文）

| キー | ja | en |
|---|---|---|
| `caption.hitConfirmed` | 攻撃が当たった | Hit landed |
| `caption.blockBreak` | ブロックが壊れた | Block broken |
| `caption.blockHit` | ブロックを叩く | Block being hit |
| `caption.blockPlace` | ブロックを置いた | Block placed |
| `caption.pickup` | アイテムを拾った | Item picked up |
| `caption.pickupCount` | {name} ×{n} | {name} ×{n} |
| `caption.xp` | 経験値を拾った | Experience collected |
| `caption.footsteps` | 足音 | Footsteps |
| `caption.hurt` | ダメージを受けた | You took damage |
| `caption.fallDamage` | 落下ダメージ {n} | Fall damage {n} |
| `caption.eat` | 食べている | Eating |
| `caption.drink` | 飲んでいる | Drinking |
| `caption.door` | 扉が開いた / 閉じた | Door opened / closed |
| `caption.chest` | チェストが開いた / 閉じた | Chest opened / closed |
| `caption.furnace` | かまどが燃えている | Furnace crackling |
| `caption.water` | 水が流れている | Water flowing |
| `caption.lava` | 溶岩がはねている | Lava popping |
| `caption.zombie` | ゾンビのうめき声 | Zombie groans |
| `caption.skeleton` | 骨が鳴る音 | Skeleton rattles |
| `caption.creeper` | クリーパーがシューという音 | Creeper hisses |
| `caption.spider` | クモの足音 | Spider skitters |
| `caption.enderman` | エンダーマンの声 | Enderman vwoops |
| `caption.explosion` | 爆発 | Explosion |
| `caption.arrow` | 矢が飛んできた | Arrow incoming |
| `caption.bowShoot` | 矢を放った | Arrow fired |
| `caption.shieldBlock` | 盾で防いだ | Blocked with shield |
| `caption.thunder` | 雷 | Thunder |
| `caption.portal` | 門のうなり | Portal hums |
| `caption.dragon` | 竜の咆哮 | Dragon roars |
| `caption.fishBite` | 浮きが沈んだ — 今すぐ右クリック | Bobber dipped — right-click now |
| `caption.animalFollow` | {animal}が付いてくる | {animal} is following |
| `caption.animalLove` | {animal}が恋をしている | {animal} is in love |
| `caption.babyBorn` | 子どもが生まれた | A baby was born |
| `caption.sheared` | 羊の毛を刈った | Sheep sheared |
| `caption.levelUp` | レベルが上がった | Level up |

## 11. S28 通知・トースト・状態

| キー | ja | en |
|---|---|---|
| `toast.advancement` | 進捗を達成: {name} | Advancement made: {name} |
| `toast.screenshot` | スクリーンショットを保存しました | Screenshot saved |
| `toast.screenshotOpen` | 開く | Open |
| `toast.levelUp` | レベル {level} になりました | Reached level {level} |
| `toast.saved` | 保存しました（{time}） | Saved ({time}) |
| `toast.inventoryFull` | 持ち物がいっぱいです | Your inventory is full |
| `toast.bedMissing` | ベッドが見つからないか、ふさがれていました。初期地点で復活しました。 | Your bed was missing or blocked. You respawned at the world spawn. |
| `toast.spawnSet` | リスポーン地点を設定しました | Respawn point set |
| `toast.reconnected` | 再接続しました | Reconnected |
| `toast.travelFailed` | 移動できませんでした | Couldn't travel |
| `toast.dimensionRegenerated` | このワールドの{dimension}を新しい地形で作り直しました（手を加えた場所は残しています） | {dimension} in this world was regenerated with new terrain (places you changed were kept) |
| `toast.exported` | 書き出しました（{file}） | Exported ({file}) |
| `toast.qualityDown` | 動きが重いので画質を下げました（設定で戻せます） | Lowered graphics quality to keep things smooth (you can change it in Settings) |
| `toast.qualityUp` | 動きが軽くなったので画質を戻しました | Graphics quality restored |
| `toast.lowerDistance` | 描画距離を下げると滑らかになります（設定 › 画面） | A lower render distance will run smoother (Settings › Video) |
| `toast.lowerDistanceOpen` | 設定を開く | Open Settings |
| `hud.deathMarker` | ▲ 倒れた場所 {d}m | ▲ Where you fell {d} m |
| `hud.effectTime` | {name} {mss} | {name} {mss} |
| `hud.bossHealth` | {name} | {name} |
| `hud.lowHealth` | 体力が少なくなっています | Your health is low |

## 12. S33 操作のフィードバック・S34 動物

| キー | ja | en |
|---|---|---|
| `hud.feedback.wrongTool` | この道具では手に入りません（{tool}以上が必要） | This tool won't get it ({tool} or better needed) |
| `hud.feedback.longMining` | {name} · 残り {secs} 秒 | {name} · {secs} s left |
| `hud.feedback.bow` | 引き {t} / 1.0 秒 | Draw {t} / 1.0 s |
| `hud.feedback.noArrows` | 矢がありません | No arrows |
| `hud.feedback.shield` | 構え中 | Blocking |
| `hud.feedback.shieldDisabled` | 盾が弾かれました — {secs} 秒使えません | Shield knocked away — unusable for {secs} s |
| `hud.feedback.riding` | Shift で降りる | Press Shift to get off |
| `hud.feedback.hungerNoSprint` | おなかが空いて走れません（満腹度 {max} 以下） | Too hungry to sprint (hunger {max} or lower) |
| `hud.feedback.cooldown` | まだ繁殖できません（あと {mss}） | Can't breed yet ({mss} left) |
| `hud.feedback.notFuel` | これは燃料になりません | That isn't fuel |
| `hud.feedback.notSmeltable` | これは焼けません | That can't be smelted |
| `hud.feedback.takenByOther` | ほかの人が先に取りました | Someone else took it first |
| `f3.baby` | 子ども · 大人まで {mss} | Baby · grows up in {mss} |
| `f3.woolNone` | 毛: なし | Wool: none |

## 13. S14 保存失敗

| キー | ja | en |
|---|---|---|
| `save.failed.title` | 自動保存に失敗しました | Autosave failed |
| `save.failed.last` | 最後に保存できたのは {relative}（{time}） | Last successful save: {relative} ({time}) |
| `save.failed.retry` | もう一度保存 | Save Again |
| `save.failed.export` | ファイルに書き出す | Export to File |
| `save.failed.note` | 保存に成功するまでこの通知は消えません · 次の自動再試行まで {mss} | This stays until saving succeeds · Next retry in {mss} |
| `save.reason.quota` | このブラウザの保存容量が足りません。 | This browser is out of storage space. |
| `save.reason.permission` | ブラウザの設定で保存が止められています。 | Saving is blocked in your browser settings. |
| `save.reason.conflict` | 別のタブがこのワールドを書き換えました。 | Another tab changed this world. |
| `save.reason.other` | 保存中に問題が起きました。 | Something went wrong while saving. |
| `save.retrying` | 保存しています… チャンク {n} / {total} | Saving… chunk {n} / {total} |
| `save.recovered` | 保存しました（{time}）。この通知は 5 秒で消えます | Saved ({time}). This closes in 5 seconds |

## 14. 作業 UI 共通・S08 持ち物・S27 クリエイティブ

| キー | ja | en |
|---|---|---|
| `work.closeKey` | 閉じる {key} | Close {key} |
| `work.inventory` | 持ち物 | Inventory |
| `work.hotbar` | ホットバー | Hotbar |
| `work.legend` | Shift+クリックで移動 · ダブルクリックで集める · 1〜9 で入れ替え | Shift-click to move · Double-click to gather · 1–9 to swap |
| `work.legendTouch` | タップで選ぶ → タップで移す · 長押しで半分 · 2 本指でまとめて移動 | Tap to pick → tap to move · Hold for half · Two-finger tap to move all |
| `inv.title` | 持ち物 | Inventory |
| `inv.crafting` | クラフト | Crafting |
| `inv.canMake` | 今の持ち物で作れるもの | What you can make now |
| `inv.needsTable` | 作業台で作れます（3×3） | Needs a crafting table (3×3) |
| `inv.nextGoal` | 次の目標 | Next goal |
| `inv.offhand` | オフハンド | Off hand |
| `inv.armorSlot.head` / `.chest` / `.legs` / `.feet` | 頭 / 胴 / 脚 / 足 | Head / Chest / Legs / Feet |
| `inv.descLegend` | クリックで 1 回分 · Shift+クリックで作れるだけ | Click for one · Shift-click for as many as possible |
| `creative.title` | すべてのアイテム | All Items |
| `creative.search` | 名前で探す（ひらがな・カタカナ・英語） | Search (kana or English) |
| `creative.tab.building` / `.colored` / `.natural` / `.functional` / `.redstone` / `.tools` / `.food` / `.all` | 建築 / 色つき / 自然 / 機能 / レッドストーン / 道具 / 食べ物 / すべて | Building / Colored / Natural / Functional / Redstone / Tools / Food / All |
| `creative.trash` | ゴミ箱（置くと消えます） | Trash (deletes items) |
| `creative.legend` | クリックで 1 つ · Shift+クリックで 64 個 · ホットバーへドラッグ | Click for one · Shift-click for 64 · Drag to hotbar |

## 15. S09 作業台・S10 かまど

| キー | ja | en |
|---|---|---|
| `table.title` | 作業台 | Crafting Table |
| `table.recipeBook` | レシピ帳 | Recipe Book |
| `table.tab.craftable` / `.tools` / `.building` / `.all` | 作れる / 道具 / 建材 / すべて | Craftable / Tools / Building / All |
| `table.badge.craftable` | 作れる | Craftable |
| `table.badge.nextGoal` | 次の目標 | Next goal |
| `table.badge.missing` | 材料不足 | Missing items |
| `table.ingredients` | {list} | {list} |
| `table.missing` | {name}が {n} 足りません | Need {n} more {name} |
| `table.missingJoin` | 、 | , |
| `table.status.ok` | 作れます | Ready to craft |
| `table.status.noMatch` | この並びで作れるものはありません | Nothing matches this pattern |
| `furnace.title` | かまど | Furnace |
| `furnace.input` | 焼くもの | Input |
| `furnace.fuel` | 燃料 | Fuel |
| `furnace.fuelLeft` | あと {n} 個分 | {n} more items |
| `furnace.fuelGuide` | 原木 1 = {logItems} 個分 · 石炭 1 = {coalItems} 個分 | 1 log = {logItems} items · 1 coal = {coalItems} items |
| `furnace.timeLeft` | 残り {secs} 秒 | {secs} s left |
| `furnace.noFuel` | 燃料がありません | Out of fuel |
| `furnace.output` | できあがり | Output |
| `furnace.keepsGoing` | 閉じても焼き続けます | Keeps cooking when closed |
| `furnace.goalEat` | 焼いた牛肉を食べる — ホットバーで選び、右ボタンを押し続けると食べられます（満腹度 +{n}） | Eat the cooked beef — select it on the hotbar and hold the right button (hunger +{n}) |

## 16. S17 チェスト・S31 ホッパーとディスペンサー

| キー | ja | en |
|---|---|---|
| `chest.title` | チェスト | Chest |
| `chest.titleLarge` | 大きなチェスト | Large Chest |
| `chest.used` | {used} / {total} 使用 | {used} / {total} used |
| `chest.sort` | 整理する | Sort |
| `chest.sortDesc` | 種類、数の順に並べ替えます | Sorts by type, then count |
| `chest.deposit` | 同じ物をしまう | Deposit Matching |
| `chest.depositDesc` | チェストにある種類だけ、持ち物から移します | Moves only items already in the chest |
| `chest.takeAll` | すべて取り出す | Take All |
| `chest.ender.title` | エンダーチェスト | Ender Chest |
| `chest.ender.desc` | 中身はあなた専用です。どのエンダーチェストから開いても同じ中身が出ます。 | Only you can see this. Every ender chest opens the same contents. |
| `chest.shulker.title` | シュルカーボックス | Shulker Box |
| `chest.shulker.desc` | 壊しても中身ごと持ち運べます。中にシュルカーボックスは入れられません。 | Keeps its contents when broken. Can't hold other shulker boxes. |
| `hopper.title` | ホッパー | Hopper |
| `hopper.active` | {target}へ送っています | Sending to {target} |
| `hopper.locked` | 信号を受けています（止まっています） | Receiving a signal (stopped) |
| `hopper.rule` | 1 個を {secs} 秒ごとに、向いている先へ送ります。真上のコンテナと落ちた物を吸い込みます。信号を受けている間は止まります。 | Moves one item every {secs} s toward where it points. Pulls from the container above and items on top. Stops while powered. |
| `dispenser.title` | ディスペンサー | Dispenser |
| `dispenser.idle` | 待機中 | Waiting |
| `dispenser.fired` | 信号を受けた — 1 個を撃ちました（{name}） | Powered — dispensed one {name} |
| `dispenser.rule` | 信号ごとに 1 つを前に出します。矢は撃ち、水と溶岩のバケツは置き、ほかは落とします。どの枠から出るかは決まっていません。 | Dispenses one item per signal. Shoots arrows, places water and lava, drops anything else. The slot is random. |

## 17. S21 エンチャント・S22 金床・S23 醸造・S24 取引

| キー | ja | en |
|---|---|---|
| `enchant.title` | エンチャント台 | Enchanting Table |
| `enchant.item` | エンチャントする物 | Item |
| `enchant.lapis` | ラピスラズリ | Lapis lazuli |
| `enchant.level` | あなたのレベル {n} | Your level: {n} |
| `enchant.option` | {effect} …ほか | {effect} … and more |
| `enchant.cost` | ラピス {a} · レベル {b} を消費（必要レベル {c}） | Costs {a} lapis · {b} levels (requires level {c}) |
| `enchant.noLevel` | レベルが足りません（必要 {c} / 現在 {n}） | Level too low (need {c}, have {n}) |
| `enchant.noLapis` | ラピスラズリが足りません | Not enough lapis lazuli |
| `enchant.notEnchantable` | エンチャントできない物です | This can't be enchanted |
| `enchant.shelves` | 周りの本棚 {n} / 15 | Bookshelves nearby {n} / 15 |
| `enchant.shelvesHint` | 本棚は台から 1 ブロック空けて置くと数えられます | Bookshelves count when placed one block away from the table |
| `anvil.title` | 金床 | Anvil |
| `anvil.rename` | 名前 | Name |
| `anvil.renameHint` | 空欄で元の名前 | Leave blank for the original name |
| `anvil.cost` | 費用 レベル {cost}（あなたは {level}） | Cost: {cost} levels (you have {level}) |
| `anvil.tooExpensive` | 高すぎます | Too expensive |
| `anvil.repeatNote` | 同じ物を何度も直すと費用が上がります | Repairing the same item repeatedly costs more |
| `anvil.damage` | 金床の状態: {stage} / 3 · 使うたびに {pct}% の確率で傷み、3 段階目で壊れます | Anvil condition: {stage} / 3 · Each use has a {pct}% chance to damage it; it breaks after stage 3 |
| `anvil.stage.1` / `.2` / `.3` | 傷んでいない / 欠けている / 壊れかけ | Intact / Chipped / Damaged |
| `anvil.invalid` | この組み合わせはできません | These can't be combined |
| `brew.title` | 醸造台 | Brewing Stand |
| `brew.fuel` | 燃料 · あと {n} 回 | Fuel · {n} uses left |
| `brew.timeLeft` | 残り {secs} 秒 → {result} ×{n} | {secs} s left → {result} ×{n} |
| `brew.guide` | 手引き | Guide |
| `brew.guideStep` | {a} + {b} → {result} | {a} + {b} → {result} |
| `brew.keepsGoing` | 閉じても続きます | Keeps brewing when closed |
| `trade.level` | {profession}（{levelName} · {n} / 5） | {profession} ({levelName} · {n} / 5) |
| `trade.level.1` / `.2` / `.3` / `.4` / `.5` | 新人 / 見習い / 一人前 / 熟練 / 達人 | Novice / Apprentice / Journeyman / Expert / Master |
| `trade.stock` | 残り {n} 回 | {n} left |
| `trade.outOfStock` | 在庫切れ。村人が仕事場で働くと補充されます | Out of stock. Restocks when the villager works at their job site |
| `trade.locked` | この村人が「{levelName}」になると取引できます | Unlocks when this villager reaches {levelName} |
| `trade.canTrade` | 持っている{name} {have} · 最大 {n} 回取引できます | You have {have} {name} · Up to {n} trades |
| `trade.missing` | {name}が {n} 足りません | Need {n} more {name} |
| `trade.bulkConfirm` | {give} を渡して {get} を受け取ります | Give {give} and receive {get} |
| `trade.bulkOk` | 取引する | Trade |

## 18. S32 持っている道具

| キー | ja | en |
|---|---|---|
| `held.mapLabel` | 地図: 中央が現在地。北が上 | Map: you are at the center, north is up |
| `held.compassLabel` | 初期地点は{dir} | World spawn is to the {dir} |
| `held.compassSpinning` | コンパスが回り続けています | The compass is spinning |
| `held.clockLabel` | 時計: {phase} | Clock: {phase} |
| `held.clockSpinning` | 時計が回り続けています | The clock is spinning |
| `held.clock.day` / `.dusk` / `.night` / `.dawn` | 昼 / 夕方 / 夜 / 明け方 | Day / Dusk / Night / Dawn |
| `held.dir.n` / `.ne` / `.e` / `.se` / `.s` / `.sw` / `.w` / `.nw` / `.front` / `.back` / `.left` / `.right` | 北 / 北東 / 東 / 南東 / 南 / 南西 / 西 / 北西 / 前 / 後ろ / 左 / 右 | north / northeast / east / southeast / south / southwest / west / northwest / ahead / behind / left / right |

## 19. S18 眠る・S19 チャット・S25 次元移動・S26 エンディング

| キー | ja | en |
|---|---|---|
| `sleep.sleeping` | 眠っています… | Sleeping… |
| `sleep.note` | {secs}秒眠ると朝になります · リスポーン地点をこのベッドに設定しました | Morning comes after {secs} seconds · Respawn point set to this bed |
| `sleep.wake` | 起きる | Leave Bed |
| `sleep.waiting` | ほかのプレイヤーを待っています | Waiting for other players |
| `sleep.count` | {n} / {m} 人が眠っています | {n} / {m} players sleeping |
| `sleep.awake` | 全員が眠ると朝になります（{names} さんが起きています） | Morning comes when everyone sleeps ({names} still awake) |
| `sleep.no.notNight` | 夜か雷雨のときだけ眠れます | You can only sleep at night or during thunderstorms |
| `sleep.no.monsters` | 近くに敵がいるため眠れません（{r} ブロック以内の敵を倒すか、離れてください） | You can't sleep with monsters nearby (defeat or leave those within {r} blocks) |
| `sleep.no.tooFar` | ベッドが遠すぎます | The bed is too far away |
| `sleep.no.obstructed` | ベッドの上がふさがっています | The bed is obstructed |
| `sleep.no.dimension` | ここではベッドは使えません（爆発します） | Beds don't work here (they explode) |
| `chat.to` | 全員へ | To everyone |
| `chat.count` | {n}/256 | {n}/256 |
| `chat.sendFailed` | 送信できませんでした · 再送 | Not sent · Retry |
| `chat.slowDown` | 少し待ってから送ってください | Please wait a moment before sending |
| `chat.joined` / `.left` | {name} さんが参加しました / {name} さんが抜けました | {name} joined / {name} left |
| `chat.hostChanged` | {name} さんが主催を引き継ぎました | {name} is now the host |
| `chat.travelled` | {name} さんが{dimension}へ移動しました | {name} went to {dimension} |
| `players.title` | {server} · {n} / {max} 人 | {server} · {n} / {max} players |
| `players.you` | （あなた） | (you) |
| `players.host` | 主催 | Host |
| `players.respawning` | リスポーン待ち | Respawning |
| `players.lag` | 遅延 | Lagging |
| `net.unstable` | 接続が不安定です（応答 {ms}ms）。動きが遅れて見えることがあります。 | Unstable connection ({ms} ms). Movement may lag. |
| `net.lost.title` | サーバとの接続が切れました | Lost connection to the server |
| `net.lost.retrying` | 自動で再接続しています… {k} 回目 / 5 回 | Reconnecting… attempt {k} of 5 |
| `net.lost.note` | あなたの進行はサーバ側に保存されています。この端末には保存されません。 | Your progress is saved on the server, not on this device. |
| `net.lost.now` | 今すぐ再接続 | Reconnect Now |
| `net.lost.gaveUp` | 再接続できませんでした | Couldn't reconnect |
| `travel.portalWait` | {dimension}への門の中 | Inside the portal to {dimension} |
| `travel.portalWaitNote` | 移動まで {secs} 秒 · 門から出ると取り消し | Travelling in {secs} s · Step out to cancel |
| `travel.heading` | {dimension}へ移動しています | Travelling to {dimension} |
| `travel.preparing` | 周りの地形を準備しています · {n} / {total} チャンク | Preparing terrain · {n} / {total} chunks |
| `travel.safe` | 読み込み中は時間が止まり、ダメージを受けません（シングルプレイ） | Time is paused and you can't be hurt while loading (single player) |
| `travel.note.nether1` | 到着予定 X {x} · Z {z}（元の世界の座標 ÷ 8） | Arriving near X {x} · Z {z} (Overworld coordinates ÷ 8) |
| `travel.note.nether2` | 帰りの門は到着地点に自動で作られます | A return portal is built where you arrive |
| `travel.note.end1` | エンドからは、竜を倒すまで元の世界に戻る門は開きません | No way back from the End until the dragon is defeated |
| `travel.note.end2` | ベッドは使えません（爆発します） | Beds don't work there (they explode) |
| `travel.note.overworld` | ベッドで設定したリスポーン地点へ戻ります | Returning to your bed's respawn point |

エンディングの全文（`ending.*`）は [70 §Q2](./70-scope-decisions.md#q2-エンディングの文章s26)。

## 20. S07 一時停止・S13 保存して終了・S11 死亡

| キー | ja | en |
|---|---|---|
| `pause.title` | 一時停止中 | Paused |
| `pause.titleMp` | メニュー | Menu |
| `pause.clickAnywhere` | 画面のどこかをクリックで再開 | Click anywhere to resume |
| `pause.clickAnywhereLabel` | クリックしてゲームに戻る | Click to return to the game |
| `pause.resume` | ゲームに戻る | Back to Game |
| `pause.settings` | 設定 | Settings |
| `pause.howToPlay` | 遊び方 | How to Play |
| `pause.copyAddress` | 参加用アドレスをコピー | Copy Join Address |
| `pause.saveQuit` | 保存してタイトルへ | Save and Quit to Title |
| `pause.disconnect` | サーバから切断してタイトルへ | Disconnect and Quit to Title |
| `pause.lastSaved` | ✓ 最後の保存 {relative}（自動保存は 5 秒ごと） | ✓ Last saved {relative} (autosaves every 5 seconds) |
| `pause.mpNote` | マルチプレイ中は時間が止まりません。敵に注意してください。 | Time doesn't stop in multiplayer. Watch out for mobs. |
| `pause.relockFailed` | カーソルを固定できませんでした。ブラウザの制限で、Esc の直後は約1秒待つ必要があります。もう一度クリックしてください。 | Couldn't lock the cursor. Browsers require about a second after Esc. Please click again. |
| `pause.quitWhileFailing` | 保存に失敗しています。このまま終了すると {relative} 以降の進行が失われます | Saving is failing. Quitting now loses progress since {relative} |
| `pause.exportThenQuit` | 書き出してから終了 | Export, Then Quit |
| `pause.quitNoSave` | 保存せず終了 | Quit Without Saving |
| `quit.title` | 保存して終了しています | Saving and quitting |
| `quit.dontClose` | 保存が終わるまでタブを閉じないでください。 | Don't close this tab until saving finishes. |
| `quit.step.world` | ワールドを保存 | Save world |
| `quit.step.player` | プレイヤーの状態を保存 | Save player |
| `quit.step.stop` | 時間・敵・自動保存を停止 | Stop time, mobs, and autosave |
| `quit.step.cleanup` | メモリを片付ける | Free memory |
| `quit.step.disconnect` | サーバから切断 | Disconnect from server |
| `quit.saveFailed` | ワールドを保存できませんでした（{reason}） | Couldn't save the world ({reason}) |
| `quit.saveFailedLoss` | このまま終了すると、最後の保存（{time}）以降の進行が失われます。 | Quitting now loses progress since the last save ({time}). |
| `quit.cleanupFailed` | 片付けの途中で問題が起きました。保存は完了しています。 | Something went wrong while cleaning up. Your save is complete. |
| `quit.reload` | ページを再読み込みしてタイトルへ | Reload and Return to Title |
| `quit.toTitle` | タイトルへ | Back to Title |
| `quit.beforeUnload` | 保存中です。今閉じると進行が失われることがあります。 | Saving in progress. Closing now may lose progress. |
| `death.title` | 力尽きました | You died |
| `death.where` | 倒れた場所 {coords} | Where you fell: {coords} |
| `death.items` | 持ち物（{n}個・{k}種類）はその場に落ちています | Your items ({n} items, {k} kinds) were dropped there |
| `death.expiry` | 消えるまで {mss} · 失った経験値 レベル {lv} | Despawns in {mss} · Lost {lv} levels |
| `death.markerNote` | リスポーン後、画面上部に倒れた場所の方向と距離が表示されます。 | After respawning, the direction and distance to where you fell appear at the top. |
| `death.respawn` | リスポーン | Respawn |
| `death.respawnIn` | リスポーン（{s}） | Respawn ({s}) |
| `death.saveQuit` | 保存してタイトルへ | Save and Quit to Title |
| `death.cause.mob` | {mob}に倒されました | Killed by {mob} |
| `death.cause.fall` | 高いところから落ちました（{h}ブロック） | Fell from a high place ({h} blocks) |
| `death.cause.drown` | おぼれました | Drowned |
| `death.cause.starve` | 空腹で力尽きました | Starved |
| `death.cause.lava` | 溶岩に落ちました（持ち物は燃えて消えた可能性があります） | Fell into lava (items may have burned) |
| `death.cause.fire` | 焼けてしまいました | Burned |
| `death.cause.explosion` | 爆発に巻き込まれました | Caught in an explosion |
| `death.cause.void` | 世界の外へ落ちました（持ち物は回収できません） | Fell out of the world (items can't be recovered) |
| `death.cause.player` | {name} さんに倒されました | Killed by {name} |

## 21. S12 設定

| キー | ja | en |
|---|---|---|
| `settings.title` | 設定 | Settings |
| `settings.search` | 設定を探す | Search settings |
| `settings.tab.video` / `.audio` / `.controls` / `.access` / `.language` / `.game` | 画面 / 音 / 操作 / アクセシビリティ / 言語 · Language / ゲーム | Video / Audio / Controls / Accessibility / 言語 · Language / Game |
| `settings.renderDistance` | 描画距離 | Render distance |
| `settings.renderDistanceValue` | {n} チャンク | {n} chunks |
| `settings.renderDistanceHint` | この端末の目安: {n} | Suggested for this device: {n} |
| `settings.quality` | 画質 | Graphics |
| `settings.quality.low` / `.medium` / `.high` / `.custom` | 低 / 中 / 高 / カスタム | Low / Medium / High / Custom |
| `settings.qualityLoad` | 負荷 {level} | Load: {level} |
| `settings.adaptive` | 自動で画質を調整 | Adjust graphics automatically |
| `settings.adaptiveDesc` | 動きが重いときに後処理・水の屈折・雲・解像度の順に下げます。描画距離は変えません | When things slow down, lowers effects, water refraction, clouds, then resolution. Render distance is never changed |
| `settings.renderScale` | 描画の解像度 | Render resolution |
| `settings.fov` | 視野角 | Field of view |
| `settings.brightness` | 明るさ | Brightness |
| `settings.showFps` | フレームレートを表示 | Show frame rate |
| `settings.showFpsDesc` | 右上に fps を表示します（F3 で詳細） | Shows fps at top right (F3 for details) |
| `settings.viewBob` | 歩くときの画面の揺れ | View bobbing |
| `settings.viewBobDesc` | 酔いやすい場合はオフに | Turn off if you get motion sick |
| `settings.clouds` | 雲 | Clouds |
| `settings.fullscreen` | 全画面 | Fullscreen |
| `settings.volMaster` / `.volMusic` / `.volSfx` / `.volAmbient` | 全体 / 音楽 / 効果音 / 環境音 | Master / Music / Sound effects / Ambient |
| `settings.sensitivity` | マウス感度 | Mouse sensitivity |
| `settings.invertY` | 上下反転 | Invert Y |
| `settings.keys` | キー割り当て | Key bindings |
| `settings.keyConflict` | 「{a}」と「{b}」が同じキー（{key}）です。どちらかを変えるまで、この割り当ては使われません。 | "{a}" and "{b}" use the same key ({key}). This binding is off until you change one. |
| `settings.keyUnbound` | なし | None |
| `settings.keyHelp` | 押して割り当て · Esc で取り消し · Delete で外す | Click to bind · Esc to cancel · Delete to clear |
| `settings.gamepad` | ゲームパッド | Gamepad |
| `settings.gamepadNone` | ゲームパッドがつながっていません | No gamepad connected |
| `settings.stickSensitivity` | スティック感度 | Stick sensitivity |
| `settings.deadzone` | デッドゾーン | Dead zone |
| `settings.captions` | 音の字幕 | Subtitles |
| `settings.uiScale` | UI の大きさ | UI size |
| `settings.uiScale.s` / `.m` / `.l` / `.xl` | 小 / 標準 / 大 / 特大 | Small / Normal / Large / Extra large |
| `settings.colorblind` | 色覚の補正 | Color vision |
| `settings.colorblind.none` / `.protan` / `.deutan` / `.tritan` | なし / 1 型 / 2 型 / 3 型 | Off / Protanopia / Deuteranopia / Tritanopia |
| `settings.reduceMotion` | 動きを減らす | Reduce motion |
| `settings.reduceFlashing` | 点滅を抑える | Reduce flashing |
| `settings.hintsGoals` | 操作のヒントと目標 | Hints and goals |
| `settings.languageNote` | アイテム名・字幕・メニューがすべて切り替わります。セーブデータには影響しません。 | Item names, subtitles, and menus all switch. Saves aren't affected. |
| `settings.difficulty` | 難易度（このワールド） | Difficulty (this world) |
| `settings.difficultyHostOnly` | 難易度は主催者だけが変えられます | Only the host can change difficulty |
| `settings.autosave` | 自動保存 | Autosave |
| `settings.autosaveValue` | 5 秒ごとに変更分を保存しています | Saving changes every 5 seconds |
| `settings.onboarding` | はじめの操作ガイド | Getting started guide |
| `settings.onboardingDesc` | 次にワールドに入ったとき、もう一度表示します | Shows again next time you enter a world |
| `settings.onboardingShow` | 再表示 | Show Again |
| `settings.gameTabNote` | タイトルから開いた場合、このタブは表示されません（ワールドがないため）。 | This tab isn't shown from the title screen (no world is open). |

## 22. S16 遊び方

| キー | ja | en |
|---|---|---|
| `help.title` | 遊び方 | How to Play |
| `help.tab.basics` / `.firstNight` / `.crafting` / `.animals` / `.fighting` / `.netherEnd` | 基本操作 / 最初の夜まで / クラフト / 動物 / 戦う / ネザーとエンド | Basics / First Night / Crafting / Animals / Fighting / Nether & End |
| `help.key.move` / `.jump` / `.sneak` / `.sprint` / `.mine` / `.use` / `.inventory` / `.drop` / `.pick` / `.hotbar` / `.chat` / `.hud` / `.view` | 移動 / ジャンプ / しゃがむ / 走る / 掘る・攻撃 / 置く・使う / 持ち物 / 捨てる / ブロックを選ぶ / ホットバー / チャット / HUD を隠す / 視点切替 | Move / Jump / Sneak / Sprint / Mine & attack / Place & use / Inventory / Drop / Pick block / Hotbar / Chat / Hide HUD / Change view |
| `help.firstNight.1`〜`.6` | 木を長押しして原木を集める / 板材と作業台を作る / 木のツルハシで石を掘る / 石の道具とかまどを作る / 石炭か木炭でたいまつを作る / 日没までに壁と屋根で囲う（日没 {warnSecs} 秒前に警告） | Collect logs by holding on a tree / Make planks and a crafting table / Mine stone with a wooden pickaxe / Make stone tools and a furnace / Make torches from coal or charcoal / Build walls and a roof before sunset (warning {warnSecs} s before) |
| `help.sprintRule` | 走れるのは満腹度が {sprintMin} 以上のときだけです | You can sprint only with {sprintMin}+ hunger |
| `help.sleepRule` | ベッドで {sleepSecs} 秒眠ると朝になります | Sleep {sleepSecs} seconds in a bed to skip the night |
| `help.iframes` | 攻撃を受けた直後 {iframeSecs} 秒は、続けてダメージを受けません | After taking a hit, you can't be hurt again for {iframeSecs} s |
| `help.animals` | 好物を持つと動物が付いてきます。好物を 2 頭に与えると子どもが生まれます（親は {breedMin} 分待つ） | Animals follow you when you hold their favorite food. Feed two to breed them (parents wait {breedMin} minutes) |
| `help.netherEnd` | 黒曜石で 4×5 の枠を作り、火をつけるとネザーへの門になります。エンドポータルはエンダーアイ 12 個で開きます | Build a 4×5 obsidian frame and light it to make a Nether portal. The End portal opens with 12 eyes of ender |

## 23. S20 F3（ラベル。数値は等幅でそのまま）

| キー | ja | en |
|---|---|---|
| `f3.version` | 版 {version}（{build}） | {version} ({build}) |
| `f3.fps` | {fps} fps（余力 {headroom}）· p99 {p99} ms · 目標 {target} fps | {fps} fps (headroom {headroom}) · p99 {p99} ms · target {target} fps |
| `f3.session` | セッション {state} · ワールド #{n} · UI {overlay} | Session {state} · world #{n} · UI {overlay} |
| `f3.input` | 入力 {device} · ポインタ {pointer} | Input {device} · pointer {pointer} |
| `f3.pos` | 座標 {coords} | XYZ {coords} |
| `f3.chunk` | チャンク {cx} {cz}（内 {lx} {ly} {lz}） | Chunk {cx} {cz} (in {lx} {ly} {lz}) |
| `f3.facing` | 向き {dir}（ヨー {yaw} · ピッチ {pitch}） | Facing {dir} (yaw {yaw} · pitch {pitch}) |
| `f3.biome` | バイオーム {biome} · 明るさ 空 {sky} · ブロック {block} | Biome {biome} · light sky {sky} · block {block} |
| `f3.time` | {day}日目 {time}（tick {tick}） | Day {day} {time} (tick {tick}) |
| `f3.difficulty` | 難易度 {d} · 地域 {local} | Difficulty {d} · local {local} |
| `f3.chunks` | チャンク 描画 {drawn} · 待ち {pending} · メッシュ待ち {mesh} | Chunks drawn {drawn} · pending {pending} · meshing {mesh} |
| `f3.entities` | 実体 敵 {h}/{cap} · 動物 {p} · 粒子 {particles} | Entities hostile {h}/{cap} · passive {p} · particles {particles} |
| `f3.stages` | stage（60 フレーム平均） | Stages (60-frame avg) |
| `f3.heap` | ヒープ {now} MB（開始時の {ratio} 倍） | Heap {now} MB ({ratio}× start) |
| `f3.renderer` | 描画 {renderer} | Renderer {renderer} |
| `f3.screen` | 画面 {w}×{h} · 倍率 {scale} | Screen {w}×{h} · scale {scale} |
| `f3.target` | 対象 {coords} {name}（{id}） | Target {coords} {name} ({id}) |
| `f3.mining` | 採掘 段階 {stage}/10 · {secs} 秒 · {drops} | Mining stage {stage}/10 · {secs} s · {drops} |
| `f3.drops.yes` / `.no` | 落ちる / 落ちない（{tool}以上が必要） | drops / no drop ({tool} or better needed) |
| `f3.save` | 保存 最終 {time} · 次 {next} · 未保存 {dirty} チャンク | Save last {time} · next {next} · {dirty} unsaved chunks |
| `f3.keys` | F3+G チャンク境界 · F3+B 当たり判定 · F2 スクリーンショット | F3+G chunk borders · F3+B hitboxes · F2 screenshot |

## 24. 検証の画面

ゲームの中に検証の画面は無い（50。旧 V01〜V03 と F8・F9 は削除）。システムが確かめた結果は現状サイト（55）に描画する。現状サイトの文言は 55 §5 にあり、日本語のみ。

## 25. タッチ（S29）

| キー | ja | en |
|---|---|---|
| `touch.stick` | 移動スティック | Movement stick |
| `touch.jump` | ジャンプ | Jump |
| `touch.sneak` | しゃがむ | Sneak |
| `touch.use` | 使う | Use |
| `touch.inventory` | 持ち物 | Inventory |
| `touch.pause` | 一時停止 | Pause |
| `touch.help` | 右半分をドラッグで見回す · 短くタップで置く/使う · 長押しで掘る | Drag the right half to look · Tap to place/use · Hold to mine |

## 26. 検査（mx-ui のテスト）

- ja と en のキー集合が一致しない → ビルド失敗。
- 差し込み `{x}` の名前が ja と en で一致しない → ビルド失敗。
- 文言に `minecraft`（大小無視）・`:`＋snake_case の並びが含まれる → ビルド失敗（UX#8・D16。F3 のキーは除外）。
- en のボタン文言の幅で 00 §9 のボタン幅に収まらない → 警告。
- 同梱書体（70 §Q7）に無い字が ja にある → ビルド失敗。
