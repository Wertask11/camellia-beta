# 運営runbook｜2026-12-01

作業開始前に[最新判定](release-checkpoint-20261201.md)と[外部依存](external-dependencies.md)を確認する。ここに列挙した操作を、本作業では本番へ実行していない。

## 固定Previewと認証

URLは https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/ の1件を使う。新しいLINE callback URLを増やさない。専用テストIDのみでログイン/同期/削除を受入し、普段の記録を削除しない。通常の再読み込みだけを使い、ID未取得の端末記録を消すブラウザ保存データ削除は行わない。

このCloud環境では固定ホストへの接続が公開済み構成に拒否されている。接続可能にするには構成の編集権限で当該ホストを許可し、再度接続試験する。拒否状態で認証や受入を成功扱いにしない。

## 通知

My→その他→通知。Freeでは無料IDの説明、IDでは状態確認を表示。まず状態文と、認証済みGET /api/camellia/notification-settings の固定enum reasonを確認する。未ログイン401を配信故障と取り違えない。enabled・VAPIDペア/subject・運営delivery approval・CRON_SECRET・端末権限/購読を順に照合する。秘密の値はチャットへ出さない。

設定確認後、本人の専用端末だけで許可/購読/実受信/停止/無効購読を確認する。一般利用者向けCronを検証用に実行しない。Previewの一括CronはDB/provider前にskip。配信結果不明は自動再送せず、同じ日/週の重複を防ぐ。詳細はnotification-controls-acceptance.md。

## StripeとPlus

最新の安全なCLI構文・手順は[billing-mode-approval.md](billing-mode-approval.md)。test/liveはキー、Price、Webhook secret、承認設定、台帳、戻り先を揃える。PreviewのCAMELLIA_APP_URLは上記固定URLのorigin、Productionは https://camellia-beta.vercel.app/ とする。設定値は本作業で変更していない。

PreviewのWebhookは固定URLの /api/camellia/billing-webhook。Stripeから認証Cookie無しで届くことをtest-modeログで確認する。Vercel保護による拒否があれば、必要なテスト経路だけを運営権限で調整する。全体の保護を無断で解除しない。実テストカード等はStripeの公式手順で使い、実カードでテストしない。

承認JSONの --validate はローカルのみ。--approve は必ず --mode test/live を指定し、保存しても受付OFF。未決定のPlus上限/文脈を仮の値で埋めない。--enable と本番の環境フラグは受入後の別承認。各modeで使う500円/月/JPYのPriceは1件を維持し、稼働中契約のPrice IDを勝手に差し替えない。

テスト購入/署名Webhook/権利/更新/失敗/解約/返金/記録削除後Portalを通す。test成功をlive成功にしない。--stop は対象modeの新規受付を止め、既存Webhook/Portal/支払済み期間を保持。新規共有のpartner_sharing承認も別に確認する。結果不明のCheckoutを別セッションで作り直さず、元のStripe customer/sessionを照合する。

## Place・Circle

Placeは公開21件の独立紹介が存在。料金/時間/営業時間/予約条件は公式出典と確認日を付けて補完し、推測しない。店舗担当のscope割当/解除→下書き→申請→運営審査→公開→停止→再審査、監査・閲覧/クリック集計を専用データで受入する。提携/写真の許可は実態に合わせ、無許可写真や広告表現を追加しない。クリックは来店/予約成立ではない。

Circleは2つの専用IDで投稿/コメント/反応/通報/Block/解除→既存Moderatorの処理/履歴→本人が明示したPlace手動紐付け/停止を確認する。権限付与/偽装やRules deployを代行しない。Memory/Reflection原文を公開投稿へ自動で入れない。

## 紹介・AI原価・保持/障害

紹介は予算/専用AI枠/期間/上限超過/他試用との重複/装飾の承認が欠ける間は新規受付しない。付与済み7日/永久装飾/基本Freeを停止しない。予約返却はreferral-reservation-acceptance.mdに沿い、dry-run/digest/明示apply、unknown/inflight/法務holdは保全する。

AI単価の出典/確認日/validUntil/承認と各使用モデルを照合する。本文はログへ出さず、失敗/再試行/thinking/不明usageを含め観測し、推定と実請求を分ける。新規Plusの追加枠を止めてもFree30回は保つ。旧付与済み権利を勝手に遡及制限しない。

保持/削除はdata-retention-inventory.mdと法務原決定を照合する。未承認のTTL/自動消去を有効化しない。既存CLIの対象/holdと、金融原本を含む未完成の運用を区別する。専用データでdry-run→対象とdigest→明示apply→再実行/保留/監査を確認する。本番全体の一括削除/復元はしない。

障害時は新規受付・配信を個別に止め、私的原本、既存の請求/解約管理、永久権利を保全する。v4/chunk、契約policy reader、mode別承認readerを残した互換rollbackが必要。migration-and-rollback.mdを参照し、DB/Rulesを無断で巻き戻さない。
