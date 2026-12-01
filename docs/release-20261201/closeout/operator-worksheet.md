> 12月1日回答反映：Stripe test購入/Plus/解約/返金は「全部OK」、O2〜O5の提示済み具体案は「それでいい」。数値承認と実配置・外部の法的事実は別。現在の残りは [operator-runbook.md](operator-runbook.md)、決定値は approved-decisions-20261201.json。以下は質問時点の一括表で、同じ判断を再要求しない。

# 運営者の作業・決定を一括整理（12月1日）

通知の実受信は本人申告で確認済み。再度「通知が来るか」を依頼しない。受信した環境/SHAが未指定なので、全端末・全機能の受入へ拡張しない。

|ID|開くURL / 画面・手順|入力・決定内容 / 提案と根拠|成功条件 / 公開への影響|
|---|---|---|---|
|O1|https://dashboard.stripe.com/test/dashboard → Products / Developers・Webhooks / Billing・Customer portal。Vercel https://vercel.com/school-park/camellia-beta/settings/environment-variables のPreview|test key、500JPY/月Price、test webhook secret、Portal。戻り先CAMELLIA_APP_URLは固定Preview origin。秘密値は各管理画面のみ|テスト購入→署名Webhook→Plus→解約/返金/失敗→記録削除後Portal。既に実施済みなら結果だけでよい。未通過では決済GO不可|
|O2|承認JSONを担当者が作成→node scripts/billing-config.mjs --validate ./approved-test.json --mode test。承認操作は後続|Plus提案60回/日・直近8件/各500文字。Free30回を守りPrivacyの範囲を増やさない。60×30日=1800回、仮定0.02円/回で36円、0.2円/回で360円。税・Stripe・基盤費は別、実費未確認。採用/修正/保留を決定|運営の上限/文脈/条件版とAI単価の承認が揃う。未設定は新規申込停止、Free継続|
|O3|担当者向け scripts/referral-config.mjs / Firebase Console https://console.firebase.google.com/project/emusch-2a111/firestore/databases/-default-/data|提案：初回期間12/1〜1/1 JST、月予算5000円、1特典予約100円、追加AI30回/7日合計、4人目以降にも新規7日、過去の試用経験者は重複不可。最大50件は専用予約の比較で総AI費用保証ではない。採用/修正/保留。装飾の実物と、value/retention/costの開始基準・根拠も承認が必要|設定の全必須項目と承認済み装飾/現在単価が揃う。未承認の新規受付は開始しない。既得7日/永久装飾は維持|
|O4|https://camellia-beta.vercel.app/privacy.html と /terms.html → 保存期間・紹介条項。担当者向け scripts/retention-policy.mjs|公表済みの共有期限後30日・運用90日・決済7年・終了後6ヶ月と、未決定の会話履歴との矛盾を確認。30/90日は公表条件に沿う案。財務7年は税務担当へ欠損等の10年区分も含めて確認し、データ種別/起算点/例外を決定。数値を自動採用しない|承認した表と文書/削除処理が一致。期限欄だけを削除成功にしない。法的保持が不明な財務原本は保全|
|O5|https://camellia-beta.vercel.app/tokushoho.html /terms.html /privacy.html → 事業者表記|公開済み会社名・責任者・所在地・連絡メールが現運営情報と一致するか確認。電話請求に遅滞なく応じられる実在窓口を確保。番号はチャット不要。紹介終了2027/3/31・椿の花固定、削除『その時点』、決済提供『すぐ』等の差異は開発側で修正文案を作る|販売者の事実と承認済み条件が確定。運営者情報を開発が捏造しない|
|O6|https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/ → 専用IDで実操作|同じ固定URLのみ。LINE/Google/email、Check/一枚/会話/行動/Place/Memory/Reflection/Tree/同期/削除/Circle/共有/紹介/決済を後続手順で確認。通知受信の再試験は必須に戻さない|各手順を成功/失敗/未実施で報告。保存本文/鍵/カード/メールリンクは送らない。結果が来るまで受入未合格|
|O7|Firebase Console → Rules/IAM/既存Moderator・店舗scope。PostHog https://us.posthog.com/project/594848/insights|現行Rulesと候補diffの確認、必要な適用承認。既存Moderatorで処理しclaimsを偽装しない。新sourceの許可イベント/重複/JST/本文非送信を確認|実配置と実着信を確認。旧SHAのPASSを使わない|
|O8|GitHub PR依存列→main、Vercel Production→smoke、Stripe live設定|技術受入後にコード反映・Rules・実課金・通知の一般配信・紹介開始を個別承認。現時点では実行しない|本番で全機能受入。未確認や機能削減でGOにしない|

既に済んだ項目は結果を再利用するが、環境・対象SHA・成功範囲を明記する。まだ返事が無い項目を承認済みに変えない。提案値は本番やPreview設定へ書き込んでいない。
