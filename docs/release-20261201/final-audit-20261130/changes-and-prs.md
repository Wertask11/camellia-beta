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
