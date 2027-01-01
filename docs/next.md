# 次の作業

- 更新: 2027-01-01（online-ranking の後）

## やること
`https://random-type.mahoubin.com/` は Cloudflare Workers + Static Assets で公開済み。オンラインランキング（Cloudflare Workers + D1）の実装をコミット・`main` へ push 済み。

次のステップ候補：

- 本番サイト（`https://random-type.mahoubin.com/`）でのオンラインランキング動作確認
  - D1 スキーマ（`db/schema.sql`）の適用と Workers デプロイ反映の確認
  - プレイ開始時のセッション発行（`POST /api/session`）〜90秒完走後のスコア登録（`POST /api/ranking`）の一連の動作確認
  - 「🌐 みんな」（上位20件）と「💻 自分」（ローカル上位10件）のクリック／`Tab` キー切替、20位以内ハイライト・20位圏外の全体順位表示、通信遮断時のローカルフォールバック確認
  - 既存の表示・操作確認（伸ばし棒 `-` を含む文の入力、効果音・放置動画の音、Discord の OGP 表示、打鍵の取りこぼし、`grade-by-keys` の結果画面・旧 `localStorage` データ互換）
- 宣伝動画（`promo/random-type-promo.mp4`）の再撮影要否と手直し
  - `grade-by-keys` では動画の再撮影を行っていないため、結果場面（`lose`）に旧仕様の kpm 表記が残っている。再撮影するか判断する
  - 効果音と BGM の音量バランス・曲調の耳での確認、X での見え方（ミュート自動再生・スマホでの字幕）、縦長・正方形版の要否
- 放置したときの宣伝動画の手直し（`src/ui/attract.ts` の `ATTRACT_IDLE_MS` など。初期値はオフ）
  - 公開ページで音つき再生できるか（ブラウザの自動再生制限）、スマホ・タブレットでの見え方
- 実際に遊んでみての調整・機能改善
  - 打鍵数ベースのランク基準（`spec.md`「結果画面」の表、`src/logic/hype.ts` の `GRADE_KEYS`）と、ミス減点係数（1ミス 0.2 打鍵、`GRADE_MISS_PENALTY`）
  - 結果画面の3択ボタン・ランキング画面での登録やタブ切替の使い心地
  - フィーバー突入コンボ数（15）、節目の間隔、「見つけた」の 1.2 秒、メーターの上昇速度・効果音
  - 演出の多さ・効果音の音量や音色、難易度カードのおすすめの一言、画面文字の読みやすさ
- 問題文の追加・入れ替え
- スマホ・タブレットでの扱い（キーボード前提のゲームなので案内を出すかなど。対応を変えたら `README.md` も更新）
- 実機で日本語入力 ON のまま Space / Enter を押したときの確認（開始はするがプレイ中の打鍵で IME 警告が出る想定）
- ライセンス（`LICENSE` ファイル）の追加、および `README.md` へのスクリーンショット追加

## 着手前にユーザーへ確認すること
- 本番サイト（`https://random-type.mahoubin.com/`）でのオンラインランキングの動作確認結果や気になる点があるか
- 次に進める作業（本番での調整、宣伝動画の再撮影、ゲームバランス調整・機能改善など、上の候補以外でもよい）

## メモ
- 公開基盤は Cloudflare Workers + Static Assets + Cloudflare D1（`https://random-type.mahoubin.com/`、ルート配信 `base: '/'`、`.node-version` で Node 24 系を指定、`wrangler.jsonc` / `worker/` / `db/schema.sql`）。GitHub Actions（`.github/workflows/ci.yml`）は `main` への push・PR・手動実行でテストとビルドのみ実行する
- 作業フォルダは `C:\work\creative\RANDOM_TYPE-new`。隣の `RANDOM_TYPE` は旧フォルダで、origin が非公開の `Mu4096/random-type-old` を指している。旧フォルダでセッションを開いていたらユーザーに伝えて新フォルダで作業する
- push はユーザーの指示があったときだけ。ユーザーはまとめて push する方針
- ログの時刻は推測しない。書く前に毎回 `date "+%Y-%m-%d %H:%M"` を実行し、結果を見てから書く（`AGENTS.md` の「ログ」）
- ユーザーの PowerShell では `npm.cmd` を使う（`AGENTS.md` のコマンド欄）。本番と同じ形の確認は `npm.cmd run build` → `npm.cmd run preview` で http://localhost:4173/（オンライン API を含めたローカル検証は Wrangler を使う）
- 遊び方・操作・ファイル構成を変えたら `README.md` も合わせて直す
- オンラインランキング API は `worker/index.ts`（`POST /api/session`, `GET /api/ranking`, `POST /api/ranking`）と `worker/validation.ts`（経過時間 85秒〜30分、1回限りトークン、`correct: 0..1500`・`miss: 0..2000`・`qwertyMiss: 0..2000` の独立検証）、フロントの通信は `src/ui/onlineRanking.ts`
- `src/logic/ranking.ts` の `sanitizeEntries` は、旧バージョンの `localStorage` に残っている `kpm` 付きエントリを読み込んでも壊れず、必要な6フィールド（`id`, `name`, `correct`, `miss`, `qwertyMiss`, `date`）だけを残して取り込む後方互換実装になっている
- 演出の判定（コンボ・ランク評価など）は `src/logic/hype.ts`（`GRADE_KEYS`, `GRADE_MISS_PENALTY`, `gradeKeys`, `grade`, `gradeMeterLevel`）、パーティクルと飛び出す文字は `src/ui/fx.ts`
- タイトルの難易度カードのミニキーボードは `app.ts` の `shuffleDemo`（タイトル文字の入れ替えと同じタイマーで動く）
- ユーザーは傾いた文字の帯を好まない（「キーが入れ替わる！」の傾きは外した）。タイトル画面のサブタイトルは削除済み。新しい装飾で傾けるときは確認する
- 開始キーは Space / Enter（テンキーの Enter 含む、自動リピートは無視。判定は `app.ts` の `isStartKey`）。開始時の IME 判定はなく、タイトルに「日本語入力モードをオフにしてください」（`.ime-notice`）を常に出す。プレイ中の IME 判定（`isImeKey` と `showWarning`）は残している
- 結果画面は Space＝もう一度 / Enter＝ランキング / Esc＝タイトル。未登録の記録は `app.ts` の `draft` に持ち、結果から入ったランキング画面（`showDraftRanking`）で「あなた（未登録）」の行として差し込む。1回の入力でローカル（10位以内なら保存）とオンライン（セッションがあれば送信）を同時登録する。Backspace・ボタンで登録しない（`declineRegister`）を選べる
- 難易度カードの説明文（`app.ts` の `DIFFICULTIES` の `desc`）は HTML として埋め込まれる。ちょっぴりは `<br>` で改行している
- ランクのハンコは `.grade-GOD` など（`style.css`）。GOD は紫の台に虹色の点滅、S は黄色の塗りだけ
- 結果画面のランクのメーターは `app.ts` の `meterHtml`・`raiseMeter`、高さの計算は `hype.ts` の `gradeMeterLevel`。メーター内の色分けは `.g-GOD` など（ハンコ用の `.grade-*` はアニメーションが付くので使わない）。単位札は `.meter-unit`（「打鍵数」、`white-space: nowrap`）。ハンコはメーターの右に `--level` の高さで置く。メーターの効果音（`meter`・`meter-line`）と全体の効果音は耳では未確認
- ブラウザでの自動確認は、`window` に `keydown`（`code` 指定）を dispatch すれば打てる。伸ばし棒は `event.code = 'Minus'` の `keydown` を dispatch する
- 結果画面をすぐ見たいときは `performance.now` を一時的に差し替える。`Performance.prototype.now.bind(performance)` を使う（`bind` しないと Illegal invocation でゲームループが止まる）。差し替えると `fx.ts` の rAF 時刻とずれてコンソールにエラーが出るが確認用の副作用
- OGP 画像は `tools/ogp.html` を直して、先頭コメントのコマンド（PowerShell）で `public/ogp.png` に書き出す（Git Bash から `msedge.exe` を呼ぶと書き出せなかった）。ファビコンは `public/favicon.svg`（SVG 1枚のみ）
- 指の範囲の枠はキーボード背面の SVG（`.finger-zones`）。キーの `offsetLeft`/`offsetTop` から描くので `.keyboard` は `position: relative`。`--key-gap`（14px）を狭めると隣の範囲の線がくっつく。スマホ幅での見た目は未確認
- 宣伝動画は `node promo/capture.mjs`（全部）・`node promo/capture.mjs 場面名…`（部分撮り直し）・`--still 場面名 秒…`（確認用コマ）・`--render`（音と動画のまとめのみ）。Chrome（なければ Edge）と ffmpeg が必要。ヘッドレス Edge は連続撮影で応答しなくなるため Chrome を優先している（`promo/cdp.mjs`）。コマ画像は `promo/out/`（git 管理外）
- 台本の `at(時刻, fn)` は仮想の絶対時刻。`hunt`・`chaos`・`lose` は `clips.mjs` の `seed` で展開が決まる。`hunt` の撮り始め（`director.ts` の `HUNT_START`）は1文クリア時刻に依存するため、種や打ち方を変えたら `--still` で合わせ直す
- 放置動画は `src/ui/attract.ts`（`AttractVideo`）。📺 設定は `localStorage` の `random-type:attract`（`'1'` のときだけオン、初期値オフ）。宣伝動画を作り直すとゲーム内で流れる動画も変わる（同じファイルを import）
- 宣伝動画の字幕は全場面で上（`promo.css`）。テロップに Dela Gothic One を使うときは `font-weight: normal` にする（太字にすると字がつぶれる）
