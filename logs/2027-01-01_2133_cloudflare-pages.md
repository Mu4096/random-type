# Cloudflare Pages 公開に向けた準備
- 状態: 完了
- 開始: 2027-01-01 21:33

## 目的
公開先を GitHub Pages（`https://mu4096.github.io/random-type/`）から Cloudflare Pages（`https://random-type.mahoubin.com/`）へ移行するためのコード・設定・ワークフロー・README の準備を行い、テストとビルド出力を検証する。

## 経過
- 21:33 `AGENTS.md`・`docs/spec.md`・`docs/history.md`・`docs/next.md`・最新ログ（完了済み）および対象ファイルを確認し、作業を開始
- 21:34 `vite.config.ts`・`index.html`・`README.md` を更新し、`.node-version`（`24`・LF）と `.github/workflows/ci.yml` を新規作成、`.github/workflows/deploy.yml` を削除
- 21:35 `npm test`（7ファイル・239テスト全通過）と `npm run build`（型チェック＋Vite ビルド成功）を確認。`dist/index.html` のアセット参照が `/assets/...`・`/favicon.svg`、OGP URL が `https://random-type.mahoubin.com/` および `https://random-type.mahoubin.com/ogp.png` であることを確認し、状態を `OK待ち` に更新
- 21:40 ユーザーから OK とまとめて進める指示を受領。`docs/spec.md`・`docs/history.md`・`docs/next.md` を更新し、状態を `完了` に変更。続けてテスト・ビルド検証、コミット、`main` への push、旧 GitHub Pages の停止を実施

## 判断
- [確認済み] 公開 URL を `https://random-type.mahoubin.com/` とし、`vite.config.ts` の `base` をルート配信の `'/'` にシンプル化する
- [確認済み] `index.html` の `og:url` を `https://random-type.mahoubin.com/`、`og:image` を `https://random-type.mahoubin.com/ogp.png` に更新する
- [確認済み] Cloudflare Pages のビルド環境向けに Node.js 24 系を指定する `.node-version`（`24`・末尾改行 LF）を新規作成する
- [確認済み] `README.md` の公開 URL・`npm run preview` の案内 URL（`http://localhost:4173/`）・技術構成・ディレクトリ構成を Cloudflare Pages 構成へ更新する
- [確認済み] 旧 GitHub Pages（`Mu4096/random-type`）を停止する
- [AI判断] `base: '/'` のまま GitHub Pages（`/random-type/`）へ自動デプロイされるとアセットパスが壊れるため、`.github/workflows/deploy.yml` を削除し、`main` への push・PR・手動実行で `npm test` と `npm run build` を行う `.github/workflows/ci.yml` に置き換えた
- [AI判断] `.github/workflows/ci.yml` の `actions/setup-node@v4` では `node-version-file: .node-version` を参照し、Cloudflare Pages と CI で Node バージョン指定を一元化した（あわせて同一ブランチの古い実行を打ち切る `concurrency` と最小権限 `contents: read` を設定）

## 未解決
- 外部サービス側の作業（Cloudflare ダッシュボードでの Pages プロジェクト作成とカスタムドメイン `random-type.mahoubin.com` 設定）は別途実施
