> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# A. Camellia正式リリース最終監査（11月30日）

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


**総合判定：NO-GO。修正候補を作成し検証したが、正式公開の受入はまだ完了していない。**

main/Productionは930c0d8を維持。最新mainから作業し、依存・データ・通知・決済・紹介・共有/Place・統合試験のdraft PR #124〜#130へ分割し、その後PR131の紹介計測、PR132の通知入口、独立の紹介予約枠修正を追加した。既存の未マージPR84〜104を盲目的に統合していない。

今回解消した主なコード問題：保存済Fortuneの引き直し、長い会話で全同期が止まる問題、通知の包括的な準備中表示/鍵不一致/多端末上書き/日次上限、Stripe test/live共通保存/Price未照合/承認抜け/不安定なCheckout/新形式返金/停止時の契約管理、課金計測の同意/識別子/初回更新混同、メールID紹介/履歴取消/永久装飾ページング、共有の購入受付依存/古い履歴取消/停止Place、未登録Place保存、未照合AI証拠の保持。

当初候補は72/72 unit・20 emulator suites・build・6幅を再実行。後続の予約枠修正ではlint/typecheck、73/73 unit・全21 Firestore emulator suites（新transaction20項目含む）・buildを新たに再実行した。通知入口は6幅×Free/合成認証の12ケースPASS。初回の本番実行用依存監査はCritical/Highがともに0。後続監査では本番実行用0 Critical/0 High/11 Moderate/1 Low、開発用を含む全体2 Critical/5 High/21 Moderate/1 Lowを確認した。開発用の警告も未解消扱いで別途修正する。合成Auth/Stripe/providerの成功を実サービス成功と呼んでいない。

実本番では公開ページ・21件の実在紹介・API statusと基本導線を確認した。ブラウザは環境CA制約のため、TLS検証付きHTTP中継で実内容を描画した。AIは2例の返答表示を確認し、うちLactoneでGeminiを照合。これを全品質/streaming/実OS/認証のPASSに広げない。PostHog594848の既存production host実着信も確認したが、新候補の受入とは分ける。

最大の実行障害：ユーザーのVercel画面でHobby上限12関数の超過を特定。13→12関数へ統合し、既存API URLをrewriteで維持した。新候補のVercel Deployment成功をGitHubで確認した。固定Previewを履歴保全して更新しbuild Readyを確認。本人受入を引き続き行う。本番には反映していない。

残る開発：Plus契約ごとの会話policyの統合、公開Placeの構造化条件の整備/全カタログ条件検索の扱いなど。紹介の予約返却の運営受入と、成立・装飾計測の実着信は別の検証残。残る運営受入：実Stripe一式、専用実端末通知、最新SHAの実認証/2端末/削除/Circle/Moderator/店舗scope、保持/法務原決定・実配置・rollback。これらを本人しかできない作業と開発作業に分けている。

設定変更・Rules deploy・claim付与・本番課金・実返金・一般通知・紹介受付開始・イベント削除/リセット・正式発表は実行していない。

## 報告書

- 全37機能：[feature-acceptance-matrix.md](feature-acceptance-matrix.md)
- 10点尺度と評価不能：[feature-scores.md](feature-scores.md)
- 既存40項目：[completion-matrix-40.md](completion-matrix-40.md)
- 旧75指摘：[audit-comparison-75.md](audit-comparison-75.md)
- 実環境：[production-verification.md](production-verification.md)
- 決済：[billing-verification.md](billing-verification.md)
- Place：[place-verification.md](place-verification.md)
- 分析：[posthog-verification.md](posthog-verification.md)
- 法務/安全：[legal-review.md](legal-review.md)、[security-review.md](security-review.md)
- データ：[data-retention-inventory.md](data-retention-inventory.md)、[migration-and-rollback.md](migration-and-rollback.md)
- 障害/本人作業：[unresolved-blockers.md](unresolved-blockers.md)、[operator-actions.md](operator-actions.md)
- 未決定値：[proposed-settings.md](proposed-settings.md)
- 実行証拠：[test-evidence.md](test-evidence.md)
- 公開順と最終判断：[release-day-runbook.md](release-day-runbook.md)、[final-go-no-go.md](final-go-no-go.md)

最新追加の範囲とコードSHA：[referral-reservation-acceptance.md](referral-reservation-acceptance.md)、[notification-entry-acceptance.md](notification-entry-acceptance.md)。基本監査のsource SHAを後続テストのsourceと混同しない。

最新追加コード `4a52abe924e2aab965dd2c884692cf8c342bce6e`：停止中の希望復元、編集中保護、所有者切替競合、Preview全体配信ガードを修正（PR134）。最新の全再実行は74/74 unit、21 emulator suites、build、通知入口12ケースPASS。実Push、実決済、新着信は未受入。詳細は[notification-controls-acceptance.md](notification-controls-acceptance.md)。

固定Previewは8fc04d35（アプリ4a52abe）へ反映しVercel successを確認。本番930c0d8は未変更。

統合順も修復：中間PR127〜129を12関数化し、後段PR130〜134へ依存を伝播。後段の各treeは元headと完全一致。全更新headでCI/Vercelを再確認する。詳細は[stack-integration.md](stack-integration.md)。

追加の最終依存修正はPR135、source11c8e07。fresh npm ci/lint/typecheck/74 unit/21 emulator/buildと、6幅のFree・会話・通知・compiled Worker計30ケースを再実行しPASS。全依存のCritical/Highも0へ修正、Moderateは全体21・本番用11が残る。詳細は[dev-dependency-security.md](dev-dependency-security.md)。正式公開/実通知/決済の判定は変えない。

12/1追加：R-05のruntime側をsource249da0cで実装し、承認済み新契約のquota/context・旧権利・Free30をローカルで回帰。75 unit/22 emulator/build/8 browserケースPASS。Checkout/署名Webhookへsnapshotを作成・固定する側は続けて実装する。全体NO-GOと本番未反映は維持。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Place公開候補の条件検索](place-catalog-filter.md)を別差分で修正。未読ページも上限付きscanの対象とし、旧応答/通信失敗の誤表示を防止。77 unit / 24 emulator / 8幅UIと通常Nodeをローカル検証。21件の構造化公式情報・運営受入・実本番は別途必要。


2026-12-01追記：[Previewの新規決済mode境界](preview-purchase-mode.md)を追加。Preview→test / Production→liveをreadinessとservice内部で適用。77 unit/buildを再実行。既存Webhook/Portalは新規受付ガードから分離し、実決済・環境config変更は未実施。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
