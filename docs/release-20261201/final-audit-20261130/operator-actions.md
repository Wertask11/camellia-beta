# H. 運営者の権限・端末で必要な操作

監査日：2026-11-30（JST）。候補コード `97054133f6fdd979bf02fb8c12c1ef520803e4c8`。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


開発側の残実装はunresolved-blockers.mdへ分離。以下は本人のログイン、管理権限、事業判断が必要なものだけ。キー/メール本文/認証tokenをチャットへ貼らない。

## 1. まずVercelの失敗ログ（今回お願いしたもの）

[失敗した候補Deployment](https://vercel.com/school-park/camellia-beta/8SioZNi6ZkmvZDxgv4VySasQdhtW) → Build Logs → 最初のERRORとその直前後1〜3行を確認。成功条件は原因行を読めること。Codexへは秘密値を除いたエラー行だけ報告。設定を作り直す指示ではない。

## 2. 固定Previewを維持する

Vercelのcamellia-beta → Deploymentsで、修正後の候補SHAがReadyになったことを確認し、既存の固定Previewへ割り当てる。旧408073fのページを新候補の検証に使わない。新規のLINE Developersリンク追加は不要な運用とする。成功条件は固定URLの配信SHAとGitHub候補SHAが一致すること。報告はSHAとReadyの事実だけ。

## 3. 通知の設定と専用端末

Vercel → Project Settings → Environment Variablesで、対象がPreviewかProductionかを先に確認。既存のCAMELLIA_NOTIFICATIONS_ENABLED/VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY/VAPID_SUBJECT/CRON_SECRETが対象環境にあるかを確認する。値の本文は送らない。Firebase Console → Firestore → camellia_admin/release_phase1/config/notification_deliveryのapproved/enabledと原承認を照合。勝手にONにする工程ではない。

候補のMy→その他→通知で、原因別の表示を確認。専用テスト端末だけでOS許可→登録→運営が承認した専用宛先テスト→受信→アプリ側停止→次回送信なしを確認。一般利用者へのCronを手動実行しない。報告は表示状態・reasonと成功/失敗だけ。

## 4. Stripeはまずtest/sandboxを照合

Stripe Dashboardでテスト/sandbox表示を確認 → Product catalogの対象PriceがJPY500/monthか確認 → Developers/Webhooksで対象Previewのbilling-webhook署名と到達履歴 → Customer Portal設定と戻り先確認。Vercelへ鍵を入力する場合もチャットへ送らない。テストとLiveの鍵/Price/Webhook/customerを混在させない。

専用テストIDで、テスト購入/更新/失敗/予約解約/再開/返金と、個人記録削除後のPortalを受入する。成功条件はStripeとCamelliaの権利/期限が一致し、重複イベントで請求や権利が増えないこと。Live契約/返金は別承認。この段階では本番化しない。

## 5. 本人の認証とデータ受入

固定Previewの最新SHAで、普段のLINE、専用テストメール、Googleを本人が操作。専用IDのAndroidとPCで保存→反対側で確認→逆向き更新→再ログイン。消してよい専用データだけでexport/復元/個別削除/全記録削除と別端末の復活防止を確認する。成功/エラーだけ報告し、記録内容や確認リンクは不要。

## 6. Circle/店舗運営の実権限

既存Moderatorと専用2アカウントを使う。参加・投稿・コメント・受け取ったリアクション・通報・Block/解除・運営処理とauditを確認する。店舗担当は自店だけ編集でき、別店舗と公開承認は拒否されることを受入する。新claimを無断付与しない。

## 7. 事業条件の原決定を確認

紹介の月予算・専用AI枠・終了日・4人目の新規特典・他体験との重複・最終装飾、Plusの上限/文脈、保持期間について、既存の承認文書と本番設定があるなら提示する。値が未決定ならproposed-settings.mdの試算を材料に決定する。CLI例やコードコメントを承認とみなさない。報告は決定値/対象/発効日であり秘密値ではない。

公開Terms/Privacy/特商法の事業者情報、電話開示、更新/取消/返金、紹介条件、Gemini契約条件とデータ利用を照合する。法務の最終判断は運営側で行う。

## 8. PostHog

Project594848を開き、データを削除せず、候補操作のapplication/deployment/build_sha/release_versionと$insert_idを照合する。既存Insightsを保持し、正式版のJST条件を持つ新Insightsを用意する。新イベントや課金のHTTP acceptedだけを格納成功としない。報告はイベント名/時刻/版/件数だけ。
