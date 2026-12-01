> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# Camellia 2026-11-30 最終監査

[総合報告](executive-summary.md)から参照。判定はNO-GO。37機能、40採用項目、75旧指摘を省略せず追跡。

本ディレクトリのsource SHAと各証拠のSHAを確認してください。合成試験、本番公開読取、本人の過去の受入は別の証拠です。

## 追加差分の追跡

元の全項目は上記に保持。通知入口はPR132で修正し6幅12ケースを追加確認。紹介の成立/装飾計測はPR131、未使用予約枠の承認付き返却は後続で追加実装した。新しいローカル再実行は73 unit/21 emulator suites/build PASS。実配信・新イベント着信・Plus契約policy等の残課題はPASSへ変更していない。sourceと証拠は[通知入口](notification-entry-acceptance.md)・[紹介予約枠](referral-reservation-acceptance.md)を参照。

最新の通知保護PR134の追加検証は74 unit/21 emulator suites/build/12 browserケースPASS。元の40項目と37機能の実環境未受入は変更しない。[追加通知](notification-controls-acceptance.md)と[追加指摘](new-findings-20261130.md)を参照。

中間PR127〜129に残ったVercel failureも前段から12関数化し、後段へ履歴を保って伝播した。[stack-integration.md](stack-integration.md)にhead/tree/競合解消を記載。新headのCI/Vercelは再実行し、古い成功を流用しない。main/固定Preview/公開設定は未変更。

PR135の依存修正は[dev-dependency-security.md](dev-dependency-security.md)。新依存でfresh npm ci/74 unit/21 emulator/build/30 browserケースを再実行。元の40項目・37機能の実受入不足をこの合格で埋めない。

Plus条件readerの追加差分は[plus-runtime-policy.md](plus-runtime-policy.md)。source249da0cで75 unit/22 emulator suites/8 browserケース/build PASS。業務条件やStripeへの接続を完了したことにはしない。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Place公開候補の条件検索](place-catalog-filter.md)を別差分で修正。未読ページも上限付きscanの対象とし、旧応答/通信失敗の誤表示を防止。77 unit / 24 emulator / 8幅UIと通常Nodeをローカル検証。21件の構造化公式情報・運営受入・実本番は別途必要。


2026-12-01追記：[Previewの新規決済mode境界](preview-purchase-mode.md)を追加。Preview→test / Production→liveをreadinessとservice内部で適用。77 unit/buildを再実行。既存Webhook/Portalは新規受付ガードから分離し、実決済・環境config変更は未実施。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
