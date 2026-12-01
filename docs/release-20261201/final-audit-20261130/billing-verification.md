# Stripe・Plus・権利の検証

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


## 原因と修正

1. 運営承認をAPIだけでなくCheckout service内でも確認する。
2. 実Priceがactive・JPY・500円・毎月1回・per_unit・非metered・同じtest/liveか検査する。クライアントの金額を信用しない。
3. 顧客、customer binding、契約、invoice receipt、Webhook event、outboxをtest/liveごとの保存先へ分離。旧共通記録はモードを検証して読み取り、明示確認できないものをliveへ昇格させない。旧記録を上書きしない。
4. 同一account/mode/customer/priceの未完了Checkoutには安定したintent/idempotency keyを利用する。期限切れがStripeで確認できたsessionは新intentにする。不明は重複課金せず確認待ち。既存subscription/paid invoice/open sessionも検査する。
5. canonical invoiceをStripeから取得してpaid/amount/customer/price/modeを確認する。新refund形式ではPaymentIntentのinvoiceを確認する。無関係な別商品のUSDイベントは200 ignored。
6. 新規購入受付停止は既存WebhookやPortalの停止ではない。Portalはrevocation付き本人確認だけで開け、プロフィール・招待・個人記録再作成を要求しない。無効/匿名/未確認メールは拒否。
7. 購入前の明示同意・規約版・500円/月・price/modeの確認をprivate ledgerへ記録する。URLのsuccessだけではPlusを付与しない。#120の反映待ち/再照会・解約予約/取消を維持。
8. 初回購入、更新、解約、返金の計測を分ける。返金の金額は差分であり、部分返金を500円と偽らない。任意同意、プロフィール分析UUID、account epoch、取下げ、サーバー承認を検証し、test outboxは本番転換へ送らない。新dispatcherは既定OFF。

## 結果

ローカルFirestore emulator＋Stripe応答fixtureで、同時送信、mode分離、承認/Price不一致、署名、replay、古いイベント、paid/failed/cancel/refund、既得権、記録削除後の管理境界を検証した。実Stripeテストモードへの接続を一度も実行していない。実購入・実返金は0件。fixture成功をStripeテスト成功・実決済成功と呼ばない。

既存Free日30を維持。既存paid/operator/referral Plusの基本利用枠を勝手に変更していない。その結果、紹介利用者の通常Plus lane全体を紹介専用予算で制御する仕様にはなっていない。追加AI laneのみ明示選択→承認単価/期限→countTokens→予約→dispatch→推定精算/unknown保留に接続した。

Plusの承認済み会話条件を新契約へ固定し、上限/文脈を適用する旧PR #99系統の設計は、現在main/本候補と完全統合できていない。数値の最終決定は運営、契約ごとの適用・受入は開発側の残作業。既存契約へ遡って制限しない。

## 実接続の受入条件

専用テストIDとStripe sandbox/testモードの一致→実500JPY/月Price→Checkoutの最終確認→Webhook到達とPlus1件→重複再送で増えない→更新/支払い失敗/解約予約/再開/返金→個人記録削除後Portal、を同じ候補で検証する。Liveの購入や返金は別承認。Stripeキー本文は送らない。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Previewの新規決済mode境界](preview-purchase-mode.md)を追加。Preview→test / Production→liveをreadinessとservice内部で適用。77 unit/buildを再実行。既存Webhook/Portalは新規受付ガードから分離し、実決済・環境config変更は未実施。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
