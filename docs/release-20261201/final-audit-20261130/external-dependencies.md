# 外部準備・未決定・受入待ち｜2026-12-01

|項目|必要なもの/操作|未確認範囲|
|---|---|---|
|固定Preview接続|公開済みCloud構成で指定ホストを許可できる編集権限、または本人端末での実操作|接続追加申請は拒否済み、承認待ちではない|
|認証/同期/削除|専用ID、PCとAndroid Chrome、普段のLINE/email/Google。新SHAで各経路を確認|以前の本人PASSは別SHA|
|Stripe test|正しいtest key/Price500JPY月次/secret/Portal/固定APP URL/到達可能Webhook、mode別承認と決定済みPlus条件|実購入から返金/削除後管理まで未受入|
|Stripe live|本人確認・契約・live設定・法的表示と受入・開始承認|本作業で変更/課金していない|
|通知|VAPIDペア/subject、delivery承認、enabled、Cron secret、専用端末の許可・購読|停止直接reason/実受信/停止が未確認|
|紹介|予算、専用AI枠、期間、4人目以降の新規特典、重複、装飾承認|値未設定では受付停止。永久権利は維持|
|Plusの会話|上限・文脈・原価の承認|60回等の比較提案は未採用。実費・品質は未照合|
|Place|21件の構造化公式情報/出典/確認日。必要な契約と写真許可、担当者受入|独立紹介21件を提携/来店実績と混同しない|
|法務・保持|保持原決定、公開文書の期間/終了日との整合、金融原本の処理方針|全種類の自動削除運用は完成扱いにしていない|
|本番保護|現行Rules/IAM/claims、互換rollback、監視、別承認|無断deploy/claim変更無し|
|PostHog/原価|594848の新source着信と集計条件、実Gemini/請求書照合|旧source着信や推定を新しい実績にしない|
|実機/長期|Android keyboard/TalkBack、可能ならiPhone/VoiceOver/Samsung、低速通信、D7/D30の経過|合成viewportを実OSと呼ばない|

秘密値・メール本文・token・カード情報はチャットへ送らず、各サービスの設定画面で扱う。追加費用はStripe実手数料、Google APIの実契約/使用量、Firebase/Vercel/通知/監視の実プランに依存する。金額はproposed-settings.mdの仮定比較と実請求を分ける。全体はNOT READY / NO-GO。
