# online-ranking
- 状態: 完了
- 開始: 2027-01-01 22:08

## 目的
Cloudflare Workers + Static Assets + D1 によるオンラインランキング（みんなのランキング：上位20件 / 自分の記録：ローカル上位10件の切り替え）を実装し、テスト・ビルド検証を行う。

## 経過
- 22:08 作業開始。仕様・既存コードの確認を開始。
- 22:21 Cloudflare Workers + D1 バックエンド（`wrangler.jsonc` / `db/schema.sql` / `worker/*`）、共通ランキングロジック（`src/logic/ranking.ts`）、オンラインランキング API クライアント（`src/ui/onlineRanking.ts`）、ランキング UI・CSS（`src/ui/app.ts` / `src/style.css`）、`README.md` の実装を完了。
- 22:21 検証を実施。`npm test` は 8 ファイル・251 テスト全通過、`npm run build`（`tsc && vite build`）成功。変更・新規作成の全16ファイルが UTF-8（BOM なし）・改行 LF であり、`docs/spec.md` / `docs/history.md` / `docs/next.md` が未変更であることを確認。
- 22:29 ユーザー OK を受けて `docs/spec.md`・`docs/history.md`・`docs/next.md` を更新。再検証（`npm test`: 8 ファイル・251 テスト通過、`npm run build` 成功）および文字コード・改行コード確認のうえ、コミット・`main` へ push して完了。

## 判断
- [AI判断] `worker/validation.ts` の `qwertyMiss` 検証は通常ミス（`miss`）とは独立集計されるゲーム仕様に合わせ、`qwertyMiss <= miss` の制約は設けず `0..2000` の独立範囲チェックとした。
- [AI判断] `.gitignore` に `.wrangler/` を追加し、Wrangler のローカルキャッシュや D1 ローカル状態が追跡されないようにした。
- [AI判断] `worker/types.ts` に必要最小限の D1 / Assets バインディング型定義を置き、ランタイム・型定義パッケージの追加依存を増やさない構成とした。
- [AI判断] オンライン API のエラーハンドリングはフォールバック優先とし、`startPlaySession` 失敗時は `null` を返してゲーム開始を止めず、ランキング取得失敗時はエラー案内と「💻 自分の記録を見る」切替導線を表示、登録時にオンライン送信のみ失敗した場合はローカル保存済みである旨と控えめな注意文を表示するようにした。
- [AI判断] タブ・難易度の素早い切り替えやプレイやり直し時のレースコンディション対策として、`fetchSeq`（ランキング取得連番）と `playSessionSeq`（セッション取得連番）を導入し、古い非同期応答で現在の状態・表示を上書きしないようにした。
- [AI判断] 結果画面からの登録は1回のニックネーム入力でローカル（上位10件以内なら保存）とオンライン（セッションがあれば圏外でも送信して全体順位を記録）をまとめて実行し、送信中は入力欄・スコープタブ・キー操作をロックして二重送信を防止した。
- [AI判断] `POST /api/ranking` 応答に含まれる最新の上位20件・全体順位・総件数をそのまま反映し、登録直後の追加取得なしで上位20位以内ハイライトと20位圏外の「今回の順位：○位（○件中）」を表示するようにした。

## 未解決
- 本番環境（`https://random-type.mahoubin.com/`）での D1 スキーマ適用・Workers デプロイ反映後の実機動作確認。
