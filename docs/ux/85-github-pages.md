# 85 公開 — GitHub Pages で配信する前提

v1 は **GitHub Pages** で公開する（DoD-8「公開 URL で遊べる」）。GitHub Pages は静的ファイルを配るだけで、応答ヘッダを設定できず、サーバの処理も置けない。この制約が画面・保存・性能・検証に与える影響を、ここで全部決める。
他の文書でこの章と食い違う箇所は、この章に合わせて直してある。

---

## 1. 決めたこと

| # | 項目 | 決定 |
|---|---|---|
| GP1 | どのリポジトリから配るか | **mc-host-web**（ブラウザでの合成とビルドの所有者。compose ではない） |
| GP2 | 公開 URL | **`https://nerima-games.github.io/mc-host-web/`**（組織の project site）。独自ドメインは v1 では使わない |
| GP3 | 配信の仕組み | GitHub Actions のワークフローで作って `actions/deploy-pages` で出す（ブランチ配信・Jekyll は使わない） |
| GP4 | いつ出すか | `v*` のタグを打ったとき。main への push では出さない |
| GP5 | QA ビルド | **公開しない**。CI の中でだけ作って自動テストに使う（人が触る QA の画面は無い。50）。保存の名前空間は本番と分けたまま（§3。手元で両方を開いても混ざらない） |
| GP6 | 現状サイト | mc-compose の project site **`/mc-compose/`** に、システムが確かめた結果を描画する（[55](./55-status-site.md)。公開。個人情報を含まない）。性能の推移はその中の `/mc-compose/perf/`（V04） |
| GP7 | マルチプレイ | GitHub Pages はサーバを置けない。**公式サーバは v1 に無い**。S15 で利用者がアドレスを入れた `wss://` のサーバに参加する（§6） |
| GP8 | Service Worker | 使わない（70 §Q8 のまま） |

> **origin を変えると、遊んだ人のセーブがすべて見えなくなる。** IndexedDB と localStorage は origin（`https://nerima-games.github.io`）ごとに分かれているため。パス（`/mc-host-web/`）を変えても origin は同じなので残るが、**独自ドメインに移すとセーブが引き継がれない**。移すときは、旧 URL で「ファイルに書き出す」→ 新 URL で「ファイルから読み込む」の案内を 3 か月出す（S01 の帯。文言 `title.moved`）。

---

## 2. GitHub Pages の制約と、その対処

| 制約 | 影響 | 対処 | 書いた場所 |
|---|---|---|---|
| 応答ヘッダを設定できない（COOP / COEP / CSP / Cache-Control） | cross-origin isolation が無い → `SharedArrayBuffer` 不可、`performance.now()` の精度が落ちる（Chrome 0.1 ms、Firefox・Safari 約 1 ms） | SharedArrayBuffer を使わない（ワーカーとは transfer で受け渡す。80 §4.5）。stage ごとの細かい時間は手元の計測（T0）だけで合否にする（§5） | 80 §5.2、§11 |
| 同じ | CSP をヘッダで出せない | `index.html` の `<meta http-equiv="Content-Security-Policy">` で出す（§4.3） | §4.3 |
| キャッシュを決められない（観測では全ファイル約 10 分。公式の文書には書かれていない） | 新しい版が届くまで最大約 10 分。古い `index.html` が新しい版の消えたファイルを読みに行くことがある | ファイル名にハッシュを付け、**直前 2 版のファイルも残して配る**（§4.2）。版の確認は `version.json`（§4.4） | §4 |
| サイトは 1 GB まで、転送は月 100 GB まで（どちらも目安）、配信に 10 分以上かかると失敗 | 大きな素材は置けない | 初回の転送 ≤ 2 MB（§5.1）。サイト全体 ≤ 300 MB を CI で検査 | §4.5 |
| 組織の project site はすべて **同じ origin**（`nerima-games.github.io`） | 他のリポジトリのページとセーブ・設定・保存容量を共有してしまう | 保存のキーをすべて名前空間で区切る（§3）。保存容量の表示は「このサイト全体」と書く | §3、S03 |
| Jekyll が `_` で始まるファイルを無視する | ビルドが出す `_xxx.js` が 404 になる | ワークフローで出すので Jekyll は通らないが、念のため `.nojekyll` を置く | §4.1 |
| サーバ側の書き換え（SPA の fallback）が無い | URL のパスで画面を切り替えると、再読み込みで 404 | 画面は URL に出さない（状態で切り替える。今の設計どおり）。`404.html` は `./` へ戻すだけの小さなページ | §4.1 |
| 動的な処理が無い | マルチプレイのサーバ、エラーの収集、解析は置けない | マルチは外部の `wss://`（§6）。エラーは「詳細をコピー」で利用者が報告する（S30 既存）。解析は入れない | §6、§7 |
| 公開パッケージは GitHub Packages（`npm.pkg.github.com`）にある | ビルドの際に読み取り権限が要る | ワークフローに `permissions: packages: read` を付け、`GITHUB_TOKEN` で取得 | §4.1 |

---

## 3. 保存の名前空間（同じ origin を他のページと共有するため）

| 保存するもの | 本番 | QA ビルド | 所有 |
|---|---|---|---|
| IndexedDB のデータベース名 | `tsumiki-lands` | `tsumiki-lands-qa` | mc-save |
| localStorage のキー | `tsumiki-lands:<キー>` | `tsumiki-lands-qa:<キー>` | mc-sim（設定）、mx-ui（端末の状態） |
| Web Locks の名前 | `tsumiki-lands:world:<WorldId>` | `tsumiki-lands-qa:world:<WorldId>` | mc-host-web |
| `BroadcastChannel` の名前 | `tsumiki-lands` | `tsumiki-lands-qa` | mc-host-web |

- 名前空間は **mc-host-web のビルド時の定数**（`STORAGE_NAMESPACE`）1 か所から引く。文字列を各所に書かない（単体テストで `tsumiki-lands` の直書きを検査）。
- 名前空間の定義は mc-host-web が持ち、mc-save・mc-sim・mx-ui は値を呼び出し側から受け取る。3 リポジトリは `tsumiki-lands` の直書きが無いことをテストで確かめる（D-08）。
- **`localStorage.clear()`・`indexedDB.databases()` で全部消す処理を書かない**（他のページのデータまで消える）。消すのは自分の名前空間だけ。
- `navigator.storage.estimate()` は origin 全体の量を返す。S03 の表示は「このサイト全体の保存容量」とし、自分のワールドの合計（mc-save が数える）を並べて出す。
- `navigator.storage.persist()` も origin 全体に効く。要求は今までどおり最初のワールドを作ったときに 1 回（00 §11）。
- **nerima-games の他のリポジトリの Pages では、ブラウザに保存しない**（現状サイトも保存しない。55 §7）。新しいリポジトリで Pages を始めるときはこの章を読むこと（`docs/execution/pr-intake.md` に 1 行足す。doc-3）。

---

## 4. ビルドと配信（mc-host-web のワークフロー）

### 4.1 作るもの

```
dist/
  index.html            起動前検査（S30）の最小 HTML を含む。CSP の meta（§4.3）
  404.html              「ページが見つかりません」→ ./ へのリンクだけ（文言 error.notFound）
  .nojekyll
  version.json          { "version": "0.3.0", "commit": "<sha>", "builtAt": "<ISO>", "storageSchema": 3 }
  assets/               ハッシュ付きのファイル（JS・CSS・書体・音）。直前 2 版の assets も同居させる（§4.2）
  licenses.html         S26「スタッフとライセンス」と同じ内容（オフラインでも読めるよう静的に）
```

- Vite の `base` は `/mc-host-web/`。コードの中で絶対パス `/` を書かない（相対か `import.meta.env.BASE_URL`）。単体テストで `"/assets` の直書きを検査。
- ワークフローの手順: ① `pnpm install --frozen-lockfile`（`packages: read`）② 本番ビルド ③ 公開しない QA ビルドで E2E を回す ④ 直前 2 版の assets を取得して合流（§4.2）⑤ サイズの検査（§4.5）⑥ `actions/upload-pages-artifact` ⑦ `actions/deploy-pages`（environment `github-pages`）⑧ 公開後の煙テスト（§4.6）⑨ この版の `site.zip` を GitHub Release の添付に置く。

### 4.2 古い版のファイルを残す

GitHub Pages は配信のたびにサイト全体を置き換える。キャッシュに古い `index.html` が残っている人や、遊んでいる最中の人が、消えたファイル（遅れて読み込む JS・音）を読みに行って 404 になるのを防ぐ。

- 各版の `site.zip` を GitHub Release に添付しておき、次の配信で**直前 2 版の `assets/` を取り出して新しい `assets/` に合流**する（ハッシュ付きなので名前は衝突しない）。
- それでも読み込みに失敗したら（動的 import の失敗・音の 404）、`crash` にせず S30 **`updated`** を出す（§7）。

### 4.3 CSP（`index.html` の meta）

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'self' wss:;
worker-src 'self' blob:;
media-src 'self' blob:;
object-src 'none';
base-uri 'self';
form-action 'none'
```

- `style-src 'unsafe-inline'` は UI の大きさ（`--ui-scale`）などの style 属性のため。スクリプトのインラインは使わない。
- 外部の読み込みは無い（書体も同梱。70 §Q7）。`connect-src` の `wss:` はマルチプレイ（§6）。
- meta の CSP では `frame-ancestors` が効かない。ほかのサイトの iframe に入れられたときは、mc-host-web が `window.top !== window.self` を見て S30 と同じ画面で「このページは直接開いてください」を出し、ゲームを始めない（ポインタロックと保存が不安定になるため）。文言 `error.framed`。

### 4.4 新しい版の確認（S30 `outdated`）

- タイトル（S01）を表示している間だけ、表示時と以後 10 分ごとに `./version.json` を `fetch(url, { cache: 'no-store' })` で読む。時刻は Clock port から。
- 読み込んでいる版と違えば S30 `outdated`（タイトルの上に出す。プレイ中は出さない）。「今すぐ更新」は `location.reload()`。
- GitHub Pages のキャッシュがあるため、**配信から最大約 10 分は古い版が届くことがある**。それは不具合として扱わない。
- `storageSchema` が今の版より大きいワールドは、古い版では開かない（S03 の「この版では開けません」既存）。

### 4.5 大きさの検査（CI で落とす）

| 対象 | 上限 | 出典 |
|---|---|---|
| S01 が押せるまでに転送する量（gzip 後。JS + CSS + 書体 + HTML） | 2 MB | 80 §4.1 |
| そのうち JS | 1.2 MB | 新設 |
| 遅れて読むもの（音・作業 UI のアイコン地図帳の元データ）を含めた 1 版の合計 | 20 MB | 新設 |
| サイト全体（直前 2 版を含む） | 300 MB（GitHub Pages の上限 1 GB に対して余裕を持つ） | GitHub Pages の制限 |
| 1 ファイル | 25 MB | 新設 |

### 4.6 公開後の煙テスト（DoD-8）

配信のジョブの最後に、**公開された URL に対して** Playwright を回す。

1. `version.json` が今回の版になるまで 30 秒おきに確認（最大 15 分。キャッシュのため）。
2. サイトデータの無いブラウザで `https://nerima-games.github.io/mc-host-web/` を開く → S01 が押せる（時間を記録、§5.1）。
3. 新しいワールド → S04 → クリックして開始 → InGame → 10 秒歩く → 保存してタイトルへ → S01 → 同じワールドを開く（2 周目）。
4. IndexedDB の名前が `tsumiki-lands` であり、`/qa/` が 404 であることを確かめる（QA ビルドが公開されていない）。
5. 失敗したらジョブを赤にし、直前の版を出し直す（`workflow_dispatch` で版を指定して再配信できるようにしておく）。

結果は `status/v1` の `live/*` として出し、現状サイトの V01 概要と V04 性能の「公開」欄に描画する（版・URL・合否・S01 までの時間）。

---

## 5. 性能への影響（80 に反映済み）

### 5.1 ネットワーク越しの起動

80 §4.1 の起動時間は手元のサーバ（T0）での値。公開 URL では回線の分が加わるので、別に決める。

| 区間 | 回線 | 上限 | シナリオ |
|---|---|---|---|
| 初回（キャッシュなし）→ S01 が押せる | 光回線相当（下り 50 Mbps・往復 20 ms） | 2.5 s | P17 |
| 同じ | モバイル相当（下り 9 Mbps・往復 150 ms。Playwright の回線制限） | 5 s | P17 |
| 2 回目（キャッシュあり。304 の確認だけ） | 光回線相当 | 1.5 s | P17 |

- P17 は夜間に **公開中の URL** に対して GitHub Actions から測る（T0 とは別の値として現状サイトの V04 に載せる。合否ではなく回帰の検出）。
- 音は S01 では読まない。S04 の段階 1 と並べて読み、終わっていなくてもゲームは始める（音は届いた順に鳴らせるようになる）。

### 5.2 時計の精度

- GitHub Pages では cross-origin isolation が無いので、`performance.now()` の精度は Chrome 0.1 ms、Firefox・Safari 約 1 ms になる。
- **fps・p99・ロード時間**は多数のフレームの平均や ms 単位の値なので、この精度で問題ない。公開 URL でもそのまま測る。
- **stage ごとの時間と compose の編成コスト（C02）**は 0.1 ms より小さい値を足し引きするので、公開 URL では信用できない。
  - 合否と夜間の値は、**手元の静的サーバに COOP/COEP を付けた T0**（`perf:serve --isolated`）で測る。
  - 公開 URL で測った結果では、精度が足りない値に「精度 ±{res} ms」を付け、C02 は `unmeasurable`（理由「この環境では測れません（時計の精度 {res} ms）」）として出す。精度は起動時に `performance.now()` の差の最小値から求める。
- 手元の T0 は 2 種類用意する: `perf:serve`（GitHub Pages と同じ: base パス・ヘッダなし）と `perf:serve --isolated`（COOP/COEP 付き。stage 時間と C02 だけ）。R1〜R6 は前者で測る（公開と同じ条件）。

---

## 6. マルチプレイ

- GitHub Pages にはサーバを置けない。v1 の公開版では、**利用者が S15 にアドレスを入れた外部のサーバ**に参加する。公式サーバは無い。
- ページが https なので `wss://` だけ（`ws://` は S15 `InsecureContext` で止める。既存）。
- サーバは WebSocket の `Origin` に `https://nerima-games.github.io` を許可しておく必要がある。拒否されたときの理由は「サーバがこのページからの参加を許可していません」（`mp.fail.origin`）。
- S15 の画面の下に 1 行「マルチプレイには、主催者が用意したサーバのアドレスが必要です。」（`mp.needServer`）。
- サーバの立て方（mx-multiplayer のサーバを Node で起動する手順）は mx-multiplayer の README に書く。この仕様の範囲外。

---

## 7. 画面への影響

| 画面 | 変更 | 文言 |
|---|---|---|
| S01 | 独自ドメインへ移った場合の案内の帯（v1 では出さない。仕組みだけ用意） | `title.moved` |
| S03 | 保存容量を「このサイト全体」と自分のワールドの合計の 2 行に | `worlds.storageOrigin`、`worlds.storageMine` |
| S15 | サーバが必要という 1 行、`Origin` 拒否の理由 | `mp.needServer`、`mp.fail.origin` |
| S30 | **`updated`** を追加: 遅れて読むファイルが無かった（新しい版に入れ替わった）。「保存して再読み込み」で S13 → 再読み込み | `error.updated.*` |
| S30 | iframe の中で開かれた | `error.framed` |
| 404 | `404.html` | `error.notFound.*` |
| S26 | 「スタッフとライセンス」に配信元とプライバシーの 1 行 | `credits.hosting` |

---

## 8. 検証

| 何を | どこで | 合否 |
|---|---|---|
| base パスの直書きが無い、名前空間の直書きが無い | mc-host-web 単体テスト | 0 件 |
| CSP の meta があり、違反が 0 | E2E（`securitypolicyviolation` を数える） | 0 件 |
| 大きさ（§4.5） | 配信のジョブ | 上限内 |
| 公開後の煙テスト（§4.6） | 配信のジョブ | 1/1 合格（DoD-8） |
| 古い版のファイルが残っている | 煙テスト: 直前の版の `version.json` に書かれた JS を 1 つ取得して 200 | 200 |
| QA ビルドが公開されていない | 煙テスト §4.6-4 | `/qa/` が 404 |
| ネットワーク越しの起動（P17） | 夜間 | 回帰の検出のみ |

---

## 9. PR（60 に追加）

| PR | 所有 | 中身 |
|---|---|---|
| pages-1 | mc-host-web | Vite の base、`STORAGE_NAMESPACE`、`.nojekyll`・`404.html`・`version.json`・`licenses.html` の生成、CSP の meta、iframe の検出 |
| pages-2 | mc-host-web | 配信のワークフロー（§4.1 の ①〜⑨）、直前 2 版の assets の合流、大きさの検査 |
| pages-3 | mc-host-web | 公開後の煙テスト（§4.6）と P17 の夜間計測。結果を `status/v1` で出す |
| pages-4 | mc-host-web | 名前空間をビルド定数から引く（直書きの削除）。mc-save・mc-sim・mx-ui は値を受け取り、直書きが無いことをテストで確かめる（D-08） |
| pages-5 | mx-ui | S03・S15・S30（`updated`・`framed`）・S26 の文言と表示 |
| pages-6 | mc-compose（文書・スクリプトのみ） | 現状サイト（55 §9 の status-1・status-2）、`pr-intake.md` に §3 の注意（doc-3） |

順番: pages-4 → pages-1 → pages-2 → pages-3（W-B と並べて早めに。公開できる形を先に作り、DoD-8 を毎版確かめる）→ pages-5・pages-6。
