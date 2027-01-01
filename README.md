# RANDOM_TYPE

**キーボードのキーがランダムに入れ替わる、ブラウザで遊ぶタイピングゲーム。**

1文打ち終わるたびにキーの配置がシャッフルされます。指が覚えている場所はもう信用できません。画面のキーボードを見て、入れ替わったキーを探しながら日本語の短文をローマ字で打ちましょう。

▶ **遊ぶ：https://random-type.mahoubin.com/**

インストール不要。PC のブラウザと物理キーボードで遊べます（スマホ・タブレットは非対応）。

## 遊び方

1. タイトル画面で難易度を選ぶ（← → キーかクリック）
2. **日本語入力モードをオフ（半角英数）にして** Space か Enter キーを押すと、3・2・1 のカウントダウンで開始
3. 画面のキーボードで今の配置を確かめながら、表示された文章をローマ字で打つ
4. 制限時間は **90秒**。時間内に正しく打てた打鍵数を競うスコアアタック

| キー | 操作 |
|---|---|
| Space / Enter | 開始（結果画面では Space でもう一度、Enter でランキングと登録） |
| ← → | 難易度の切り替え |
| Tab | ランキング画面で「みんなのランキング／自分の記録」を切り替え |
| R | ランキングを見る（タイトル画面） |
| Backspace | ランキングに登録しない（結果から入ったランキング画面） |
| Esc | タイトルに戻る（プレイ中は中断） |

## 難易度

| 難易度 | 入れ替え方 |
|---|---|
| 🔥 簡単初心者モード | 毎回3キーずつ入れ替え。まだ動いていないキーだけが対象で、9回で全部入れ替わったら固定 |
| 🔥🔥 ちょっぴり難しめモード | 毎回5キーずつ入れ替え。変化は蓄積し、ずっと入れ替わり続ける |
| 🔥🔥🔥 激ムズカオスモード | 毎回すべてのキーを入れ替え |

入れ替わるのはアルファベット26キーと伸ばし棒（ー）の27キーだけです。数字・記号・Space・Shift などは動きません。入れ替えのたびに、対象のキーはすべて前と違う場所に移ります。

## 特徴

- **柔軟なローマ字判定**：し＝si / shi / ci、ん＝n / nn / xn、っ＝子音の重ね / xtu / ltu、拗音の分解入力（し＋ゃ）などに対応
- **「QWERTY の癖」ミス**：入れ替わっているのに、元の QWERTY 配列の位置を打ってしまうと、通常のミスとは別の演出で教えてくれます
- **ヒント**：3秒入力がないと、次に打つべきキーが点滅
- **盛り上げ演出**：コンボ、15コンボからのフィーバー、紙吹雪、入れ替わったキーを見つけたときの「みっけ！」など。演出はスコアに影響しません
- **効果音**：素材ファイルを使わず、Web Audio でその場で合成（画面の隅でミュート可）
- **放置したときの宣伝動画**：タイトル画面で30秒操作しないと宣伝動画が流れ、何かキーを押すと戻ります（画面の隅の 📺 ボタンでオン・オフ。初期値はオフ）
- **結果とランキング**：打鍵数・ミス数・最大コンボと、GOD〜D のランク評価。難易度別のオンラインランキング（みんなのランキング・上位20件）とブラウザ内（localStorage）の自分の記録（上位10件）を切り替えて確認でき、結果画面から1回の入力でまとめて登録できます

問題文は、日常・食べ物・動物・季節の行事・ことわざ・早口言葉などのオリジナル短文100文です。

## ローカルで動かす

必要なもの：[Node.js](https://nodejs.org/) LTS（v24 系）

```bash
git clone https://github.com/Mu4096/random-type.git
cd random-type
npm install
npm run dev
```

http://localhost:5173 を開くと遊べます。

> Windows の PowerShell でスクリプトの実行が無効になっている場合は、`npm` の代わりに `npm.cmd` を使ってください（例：`npm.cmd run dev`）。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動（http://localhost:5173） |
| `npm test` | Vitest でテストを1回実行 |
| `npm run test:watch` | テストをウォッチモードで実行 |
| `npm run build` | 型チェック（`tsc`）と `dist/` へのビルド |
| `npm run preview` | ビルド結果を確認（http://localhost:4173/） |

## 技術構成

- [Vite](https://vite.dev/) + TypeScript（フレームワーク・ランタイム依存なし）
- [Vitest](https://vitest.dev/) によるテスト
- Cloudflare Workers + Static Assets + D1 でフロントエンド配信とオンラインランキング API を構成（`wrangler.jsonc` / `worker/` / `db/`）。GitHub Actions（`.github/workflows/ci.yml`）で `main` への push や PR のたびにテスト・ビルドを実行

ゲームロジック（キーの入れ替え・ローマ字判定・スコア・ランキング）は DOM に依存させず、Vitest でテストしています。

## ディレクトリ構成

```
├─ index.html
├─ wrangler.jsonc        Cloudflare Workers + Static Assets + D1 設定
├─ db/
│  └─ schema.sql         オンラインランキング用 D1 スキーマ
├─ worker/
│  ├─ index.ts           Workers エントリーポイント（/api/session, /api/ranking）
│  ├─ validation.ts      API 入力バリデーション
│  └─ types.ts           D1 / Assets バインディング型定義
├─ public/
│  ├─ favicon.svg        ファビコン
│  └─ ogp.png            URL を共有したときの画像（tools/ogp.html から書き出す）
├─ tools/
│  └─ ogp.html           OGP 画像の元（Edge のヘッドレスで PNG にする）
├─ promo/
│  ├─ random-type-promo.mp4  宣伝動画（1920×1080・約30秒。タイトル画面で放置したときにも流す）
│  ├─ capture.mjs        撮影して動画にまとめる（node promo/capture.mjs。Chrome と ffmpeg が要る）
│  ├─ director.ts        動画の台本（場面ごとの動き・テロップ）
│  └─ clips.mjs ほか      場面の長さ・仮想の時計・音の合成
├─ src/
│  ├─ main.ts            エントリーポイント
│  ├─ style.css
│  ├─ logic/             ゲームロジック（DOM 非依存・テストあり）
│  │  ├─ shuffle.ts      難易度ごとのキー入れ替え
│  │  ├─ romaji.ts       ローマ字入力の判定
│  │  ├─ judge.ts        打鍵の判定（正解・ミス・QWERTY 位置のミス）
│  │  ├─ game.ts         1プレイの進行
│  │  ├─ score.ts        スコア集計
│  │  ├─ hype.ts         演出用の判定（コンボ・フィーバー・ランク評価）
│  │  └─ ranking.ts      ランキングの並び順・件数制限
│  ├─ ui/                画面・入力・演出・効果音
│  └─ data/sentences.ts  問題文
├─ docs/
│  ├─ spec.md            仕様書
│  └─ history.md         実装・判断の履歴
├─ logs/                 作業ログ
└─ .github/workflows/    CI（テスト・ビルド）
```

## 開発について

このゲームは、[Claude Code](https://claude.com/claude-code) と対話しながら開発しています。ゲームの詳しい仕様は [docs/spec.md](docs/spec.md)、これまでの実装と判断の経緯は [docs/history.md](docs/history.md) と [logs/](logs/) にまとめています。
