# H. 運営者の権限・端末で必要な操作

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


開発側の残実装はunresolved-blockers.mdへ分離。以下は本人のログイン、管理権限、事業判断が必要なものだけ。キー/メール本文/認証tokenをチャットへ貼らない。

## 1. Vercelの原因確認は完了

提供いただいた画面でHobbyの12関数上限超過を特定し、13→12関数へ修正した。追加のログ送付・Pro契約変更は不要。Vercel buildのsuccessを確認済み。固定Previewは履歴保全して更新しReadyを確認済み。

## 2. 固定Previewで本人の表示確認

固定Previewを更新した案内後に、以前と同じURLを再読み込みする。LINE Developersへ別URLを追加しない。本人しか操作できないログインを行い、My→その他→通知に出る状態を確認する。成功条件は最新候補の画面で原因別表示を読めること。報告は状態の文だけで、個人情報や秘密値は不要。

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

### Preview通知の注意

PR134以降、Vercel Previewの全体Cronは認証後もskipする。共通の受信者全員へ配信するテストに使わない。共通Firebaseであるため、購読/希望の検証は専用テストIDのみ使用する。一般配信の承認や実端末の受信を今回の合成試験で代替しない。


購入承認の最新手順はbilling-mode-approval.md。書込CLIは必ず--mode test/liveを指定し、旧root承認を直接書き換えない。実数値の決定・実Stripe test-mode受入後にだけ、対象modeの新規受付を運営が承認する。本作業で実行していない。
