# 12月1日の実行順序と停止条件

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


この手順書は公開承認ではない。現在はNO-GO。

1. R-01のHobby関数超過は修正済み。最終candidate SHAのCIを確認。#124→#130の依存を守り、重複旧RCをまとめて取り込まない。
2. 同じ固定Previewへ配信してSHAを照合。新しいLINE callbackを増やさず、本人/専用2IDで認証・同期・削除・Circle/Moderator・Place・共有・紹介・Stripeテスト・実Pushの受入を行う。
3. R-05/R-09の未接続処理を修正して再テスト。Plus/紹介/保持/公開Termsの原決定を照合。Stripe testの成功をlive購入の成功と呼ばない。
4. V3/V4/chunk-aware rollback候補と専用IDでの復旧を検証。本番Rules/IAM/claims/監視をread-only照合。Rules deploy/claim付与/データ削除が必要なら、対象diffと試験結果を示し別承認。
5. 上記条件の解消後、最終SHAと全チェックを運営へ提示し、通常main merge/production deployを実行。新規課金/通知/紹介受付/正式発表を同時に開始しない。
6. 本番の公開status、初回Check→Today→会話→Discover→Place→My、本人ログイン、既存データ、権利/Portalを少数の専用IDでsmoke test。PostHogは新しい版/配信SHAで到達を確認。
7. 運営の明示承認に基づき、必要な機能だけ個別に公開。Stripe live鍵/Price/Webhookの一致、公開契約、監視、専用ユーザーの受入を先に完了。一般利用者向けpush/Cronや紹介を無承認開始しない。
8. 最終GO判断を記録してからβ表記/正式案内や告知を切替える。release_versionは正式版の実際の公開境界で付け、過去イベントを書換えない。

障害時：新規受付・新規Checkout・配信を個別停止し、Portal/既存Webhook/権利/記録原本を保護。unknown原価/配送を盲目的に返金/再送せず、account epoch・invoice・receipt・request IDを運営だけが照合する。ログへ本文/メール/秘密値を出さない。

監視：chat error/timeout/latency・unknown usage・料金未反映/重複・通知401/403/429/5xx・scope拒否・同期CAS/失敗・分析HTTP受理と実着信の差を分ける。復旧完了は同じ不具合の実受入で判定する。
