# G. セキュリティ再監査

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


## 依存監査

npm audit --omit=dev --json：変更前Critical0/High8/Moderate17/Low5（計30）、変更後Critical0/High0/Moderate14/Low5（計19）。#120のReact19.2.9によるCritical解消を再確認し、今回の成果として重複計上しない。

今回の限定override：grpc-jsの脆弱範囲→1.14.6、image-size2.0.2→2.0.3、undici7の脆弱範囲→7.30.2、ws8の脆弱範囲→8.22.0。lockfileとnpm ciを確認した。SDK・ビルド/画像解析の到達性は異なり、「警告がある=公開画面で攻撃成功」とはしない。旧依存をすべて無条件最新へ変更していない。

残存Moderate/Lowはevidence/audit-production-fixed.jsonの全エントリを参照。Firebase Admin/GCP/auth周辺の間接依存、uuid/gaxios等と、vinext/OG/ビルド依存に残る。到達性・採用版・上流修正・更新互換性の評価を継続する。Critical/High0は侵入試験完了や無脆弱性の保証ではない。

## 境界

- Rules emulatorで他人の個人記録、未確認メール、偽Plus、一般ユーザーの運営台帳/claims/scope偽装を拒否。
- 店舗担当は自店だけ。掲載公開/証跡/監査はserver authorization。実claimsは付与していない。
- Webhook署名・モード・canonical paid invoice・所有者epoch・replay保護。Portalは本人確認を維持し、個人記録とは分離。
- 共有は暗号学的ランダムtokenのhash、私的原文/UIDをpublic responseへ混入させない。
- Push endpointの送信先allowlist、鍵整合、同一端末の所有移転、直前の停止再確認。endpoint・鍵をログへ出さない。
- PostHogはallowlist・ランダムプロフィールUUID・DNT/opt-outを維持。新課金dispatcherは明示同意と独立承認が必要。
- 本番Rules/IAM/custom claims、漏洩監査、第三者侵入試験は未検証。テスト権限を本番Admin偽装で代用していない。

## 注意する残り

紹介identity hashはprivateだが匿名データではない。保持・削除と再登録不正対策の承認が必要。全アカウント閉鎖や旧データ移行は、個人記録削除と同義ではない。残存リスクを隠してP0/P1=0とは報告しない。

## 開発用依存まで含めた最新監査

PR135/source11c8e07では開発用も対象にし、全体の2 Critical/5 Highを修正。現在0 Critical/0 High/21 Moderate/0 Low。本番実行用は0 Critical/0 High/11 Moderate/0 Low。元のprod限定値を全依存の合格と読まない。JSON・互換性試験はdev-dependency-security.mdとevidence/dev-dependencies。


2026-12-01追記：[Previewの新規決済mode境界](preview-purchase-mode.md)を追加。Preview→test / Production→liveをreadinessとservice内部で適用。77 unit/buildを再実行。既存Webhook/Portalは新規受付ガードから分離し、実決済・環境config変更は未実施。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
