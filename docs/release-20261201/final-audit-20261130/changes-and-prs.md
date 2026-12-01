> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# F. 変更・PR・配信

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


|PR|差分|head（最初の検証済みcommit）|base|
|---|---|---|---|
|#124|依存・emulator port|ba420824830b4ccd458ef898fc9c51bb8f3b05a5|main|
|#125|Fortune・archive・保持|efb62bf0b6e32a8b6bde92fdfecfb9d27946d7fd|#124 head branch|
|#126|通知|7ca7fd66dcaa15e1d0a871b3a1d07415f8f1efe2|#125 head branch|
|#127|Stripe・権利・課金計測・版別分析|0171f354c1c7d02a23e14d110b26590233e040f7|#126 head branch|
|#128|紹介・メール/匿名proof・永久装飾・明示追加AI|815783162dd0969ae2bde8bac8945d60dfbd52b9|#127 head branch|
|#129|共有・公開Place保存|b2a493516994e8a0bfd0332872ed37fd16719895|#128 head branch|
|#130|統合試験・保持追加保護・監査証拠|最初420080e、保持追加9705413、報告書は後続commit|#129 head branch|

全てdraft、未merge。#124〜#130の最初のheadでCI successを確認した。#130の新headはevidence/current-ci.jsonを参照し、SHAを取り違えない。Vercelは420080eの候補作成に失敗した。固定Previewはc8f5045へ反映しbuild Ready。Productionは変更していない。

変更ファイルの省略なし一覧はevidence/changed-files.txt。原本保持・モード分離・境界・通知停止・匿名登録proof・34追加境界・6幅を試験した。既存テストの無効化はしていない。checkout/sharing/referral/notificationの本番設定は勝手にON/OFFしていない。Privacyの任意支払い分析説明は候補文書だけで本番未反映。

## 初回監査後の独立PR

|PR|branch|実装source|base|
|---|---|---|---|
|#131|fix/camellia-referral-observation-20261130|1f50817ca154efb608acc7bc1b2d802949a5353c|#130|
|#132|fix/camellia-notification-entry-20261130|2610a41f903c63462b1ef6f8802dcc7474a2d1bf|#131|
|#133|fix/camellia-referral-reservations-20261130|44084fa|#132|
|#134|fix/camellia-notification-controls-20261130|4a52abe924e2aab965dd2c884692cf8c342bce6e|#133|

全てdraft、main未merge。#131/#132/#133のCIはsuccess。#134は別に最新headの状態を確認する。固定Previewは履歴を保全し、8fc04d35でアプリ4a52abeと同一treeを発行。build状態はevidence/latest-checks.jsonを参照。本番は930c0d8のまま。

中間PR127〜129に残ったVercel failureも前段から12関数化し、後段へ履歴を保って伝播した。[stack-integration.md](stack-integration.md)にhead/tree/競合解消を記載。新headのCI/Vercelは再実行し、古い成功を流用しない。main/固定Preview/公開設定は未変更。

|追加PR|branch|実装source|base|
|---|---|---|---|
|#135|fix/camellia-dev-dependencies-20261130|11c8e07df9f57b120df2ed43f2c38b294a6f96cd|#134|

#124〜#134は依存修復後の全headでCI/Vercel successを確認（evidence/pre-dev-pr-checks.json、同名qualityは最新runを確認）。#135は別に再実行する。固定Previewは新sourceと同一treeのc32465be9abb64ba7c51ea1e1bf93bcffaa345b5へ発行し、Ready/受入は別判定。


2026-12-01：PR136 runtime reader/quota/context（cc8404580dd84c3d65f0f89dac1271199ad20756）はCI / Vercel SUCCESS。後続branch fix/camellia-plus-contract-binding-20261201（app source dc1c0c0690ecc18bb88cedb8cb22694284d4ab84）で確認quote/不変snapshot/Stripe結合と23 emulator/76 unitを追加。両者ともmain未merge、固定Preview更新は別に確認する。


2026-12-01：PR137（head6e9de697725fdb6392f95295d5915d2ee1d56693）はCI/Vercel SUCCESS。続くfix/camellia-place-catalog-filter-20261201（app source ca74dacf9685a41bc67ad3c3e30955b53e74f9b4）で全公開候補の条件検索を接続。77 unit/24 emulator/build/8幅をローカル検証。main/Productionは930c0d8、固定Previewの発行/Ready/実受入は別判定。


2026-12-01：PR138はCI/Vercel SUCCESS。後続fix/camellia-preview-purchase-mode-20261201（source 39101d8c66514145154fc94e3af604cfb4e7fb20）で新規決済のhosted mode一致を追加。固定Previewの配信/本人受入・本番は別判定。


2026-12-01：PR139はCI/Vercel SUCCESS。続くfix/camellia-billing-mode-approval-20261201（source 75cbd7be51b0d1180988c21bec4c42bfcd4b223f）で承認設定をmode別化し、本番の既得権/Portal参照を保護。77 unit/25 emulator/build/8幅UIをローカル検証。新headのCIと固定Preview発行は別確認。
