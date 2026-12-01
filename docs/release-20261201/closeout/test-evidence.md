# 今回差分の検証証拠

実行日2026-12-01（JST）。ローカルNode24.19、GitHub ActionsはNode24系。前回77/25の結果を新しいコードの合格へ流用していない。

|対象|実行・結果|証拠と限界|
|---|---|---|
|lint|npm run lint / PASS|evidence/lint-final.log。初回のunused/escape/sort指摘は修正後に再実行|
|typecheck|npm run typecheck / PASS|evidence/typecheck-final.log|
|unit|npm test / 78/78 suites PASS|evidence/unit-all.log。最後の財務境界調整後は対象unit再実行、さらにPR141最終headのCIで全78再実行|
|Firestore|JAVA_TOOL_OPTIONS=-Xmx1024m npm run test:firestore / 26 suites PASS|evidence/firestore-all.log。32財務＋21mode assertionsは最終調整後に対象再実行。PR141最終headのCIは26組全体を再実行。demo-camellia/127.0.0.1:8185のみ|
|新財務境界|32 assertions PASS|evidence/firestore-financial-final.log。古い再送の復活拒否、精算後の新イベントを黙って捨てない409、状態変更/保留/owner/mode/親子を検証。実Stripe・実削除ではない|
|build|npm run build / PASS|evidence/build-final.log。index setup skippedであり、本番indexを適用したという意味ではない|
|法務ページの実ブラウザ|375/390/412/768/1280 ×3ページ、15ケースPASS|evidence/browser/results.jsonとスクリーンショット。ローカルChromium、横overflow/JSエラー無し。全文の適法性や全アプリ実OSの合格ではない|
|PR141 CI/Vercel|00d9de82cc855f3366c0aa67c51c66c27966b6de / SUCCESS・SUCCESS|evidence/pr141-checks.json。実装commit3cc445aからCI fixture初期化を修正した最終head|
|PR141 初回CI|FAIL→修正|作業フォルダが無いfresh runnerでENOENT。テストを無効化せず、自分の一時フォルダを生成/破棄する形へ修正。初回失敗は隠さない|
|Stripe実接続|test購入・Plus反映・解約・返金：本人「全部OK」|2026-12-01の回答。実live・継続更新/失敗・記録削除後Portal・新削除jobの合格へ拡張しない|
|通知実受信|本人確認済み|2026-12-01のユーザー指示。環境/SHA指定なし。過去の停止reason・全OS・全員配信合格とは言わない|
|固定Previewの実操作|残りは本人結果待ち|接続先追加をCloud公開設定に拒否された。既存固定URLを維持、受入表AC01〜16。迂回しない|
|Production公開read|トップ/3文書200、chat公開状態200、匿名member Free、通知設定401|evidence/production-public.json。auth前401は正しい。実ログイン/配信/決済を行っていない|
|PostHog|594848をread-onlyでtaxonomy/schema/12/1 JSTのcheck_completeを確認、0行|posthog-observation.json。新SHAの着信は未確認で、全イベント欠落・全体障害と断定しない。既存Insightsを変更していない|

UI/承認文書の別PRの最終head/CIと固定Preview発行の正確なSHAは、最終成果物のfinal-checks.json / preview-publication.jsonへ保存する。文書自身のcommit SHAを自己参照で捏造しない。Previewの配信Readyを実受入PASSにしない。

再開時に全体を監査し直す必要はない。PR141の修正済み項目とこの証拠を維持し、残る運営/外部/実受入の結果を照合する。ソース変更・新たな失敗があった場合だけ関連テストを追加実行する。

PR142のアプリ変更commit14360123abd1926643818d74dc652e87cb1a994cもCI/Vercel SUCCESS（quality job142461422067）。後続の本人決定追記は文書だけで、アプリ/テスト/設定コードの同一性を照合する。最新headのCIは最終成果物のJSONで別途確認する。
