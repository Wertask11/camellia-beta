> **後続の12月1日更新**：[残存障害の対応表](../closeout/release-completion-report.md)。通知受信・Stripe test4操作は本人確認済み、提示済み数値も承認済み。以下は過去時点の記録で、未確認の欄を現在の判定へ流用しない。

# E. 解消していない障害・未受入・担当

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。

P0の実害を今回観測したという証拠はないが、未確認をP0/P1=0へ換算しない。P1の実環境/統合ゲートが残る。期間は作業計画用の概算で保証ではない。

|ID|優先度|問題|原因/不足|担当/必要権限|解消手順|概算|公開への影響|
|---|---|---|---|---|---|---|---|
|R-01|P1 受入ゲート|Hobbyの13関数超過は修正済み。固定Previewは履歴保全して更新・build Ready。本人受入が残る|12関数化した028f8b0のVercel Deployment成功を確認|開発＋本人|候補CIと固定Preview build Readyは確認済み→固定URLで本人ログイン/通知状態を確認|配信待ち＋実受入|本番は未変更、Preview受入が済むまでmainへ未統合|
|R-02|P1|Stripeの実接続・権利・解約が未受入|fixture/emulatorまで。Stripe/Vercel接続と専用IDが無い|決済管理者＋開発|test/sandbox鍵・500JPY月次Price・Webhook・Portalを同一Previewへ設定し、購入/更新/失敗/取消/返金/削除後管理を実受入。Live実課金は別承認|2〜4時間目安|決済本番化不可|
|R-03|P1|本番通知が停止表示になった直接reasonは未確定|匿名GETは401。Vercelの設定/承認/ログや認証済み診断へアクセスなし|Vercel/Firebase管理者＋専用端末利用者|既存approved設定とCAMELLIA_NOTIFICATIONS_ENABLED、VAPIDのペア、subject、CRON_SECRET、delivery configを照合。診断reason取得後、専用端末のみ許可/受信/停止を受入|設定確認30〜60分、端末差異は別|実Push成功と報告できない|
|R-04|P1|最新コードの実認証・同期・削除/請求管理を未受入|過去の本人確認は別SHA。現環境に本人ログインなし|本人＋開発|固定PreviewでLINE/email/Googleを実操作。同一専用ID2端末で保存/競合/再ログイン/削除を試し、Stripeの契約は保持されPortalが開くことを確認|60〜120分目安|既存データ保護の本番受入未成立|
|R-05|P1|紹介/Plus会話の業務条件・実接続・原価が未受入|予算等の承認を読めず、新規Plusのreader・quota/contextと確認quote/Checkout/署名Webhookへの不変snapshot結合は追加実装しローカル検証。業務数値・実Stripe・通常Plus原価の全体保証は未受入|運営＋開発|承認済み既存設定があれば照合。無ければ予算/専用枠/終了/4人目/重複/Plus上限と文脈を決定。値を捏造せず承認設定へ反映し、実環境で新旧権利を受入。snapshot/利用枠接続の追加コードは77 unit/25 emulatorで検証済み|判断30〜60分＋開発/受入は別見積|紹介/Plus全機能完成とは判定しない|
|R-06|P1|公開Placeの硬い条件データ不足|21件に構造化料金・時間・営業時間・予約情報が無い。読込済みページだけの検索は別差分で修正/ローカル検証済み|情報整備担当＋開発|公式情報を項目別に確認し確認日/出典付きで管理画面へ入力→審査→公開。所要時間や予約不要を推測しない|21件の確認は半日〜、施設回答待ちは別|条件検索の体験品質不足。提携0件は阻害要因ではない|
|R-07|P1|本番Rules/IAM/claimsと保持削除/法務条件の未照合|本番管理接続なし。公開Termsには期間/保持の既存記載があり原決定未照合|Firebase/法務/運営管理者|既存Rules diffとIAMをread-only確認。保持原決定・公開条件を照合し専用データでdry-run→digest確認→apply→保留/監査を受入。無承認deploy/削除はしない|1〜3時間＋法務判断|データ運用/権利の保証不可|
|R-08|P1|新候補の2アカウントCircle/Moderator/店舗連携未受入|過去の本人PASSは新SHAへ転用していない|既存Moderator＋テスト利用者|専用2IDで参加/投稿/コメント/リアクション/通報/Block/解除→既存Moderator処理/監査→手動公開Place紐付け/停止を受入|45〜90分目安|権限と公開範囲の実配置が未確認|
|R-09|P2 実受入待ち|紹介の未使用予約枠返却・成立計測は追加実装、運営受入/着信は未確認|PR131で安定した成功receiptと装飾計測を接続。PR132後続で承認・digest付き予約返却を追加。未知usageは保持|開発＋運営|referral-reservation-acceptance.mdの手順で専用データを受入し、594848へ新イベントの実着信を確認。全AI費用や実請求の照合と混同しない|運営受入と着信確認が必要|原価全体・Plus契約policyのR-05は未解消|
|R-10|P2|実OS・読み上げ・低速性能・長期価値が未検証|Chromiumの6幅と実応答中継は実端末ではない|本人＋開発|Android Chrome/TalkBack/OS keyboard、可能ならiPhone Safari/VoiceOver・Samsung、低速回線、画像、エラー復旧を実操作。D7/D30は経過後の実測|端末試験60〜120分、長期指標は経過が必要|実OS品質保証・継続率を捏造しない|

実装済み・未接続・未検証・未決定を混同しない。R-09の追加実装は別証拠であり、Plus契約policy等の開発側の残りを「本人しかできない作業」に付け替えない。旧PR84〜104をまとめてmergeして解消したことにはしない。

R-05のruntime側追加は[plus-runtime-policy.md](plus-runtime-policy.md)。新規契約を発行する側と実Stripe受入は後続。未決定の回数は選んでいない。

2026-12-01：新規Plusのwriter/runtime接続は [plus-contract-binding.md](plus-contract-binding.md) と新証拠へ更新。R-05全体や実決済を完了にはしない。


2026-12-01最新：新契約writer/reader・mode承認は追加実装済み。財務原本を含む全保持/削除運用は未完成。最新の未実装/未接続/未決定をrelease-checkpoint-20261201.mdで区別し、全体CODE COMPLETEと偽らない。固定Preview43d6cb3はReady。接続先追加は公開済み環境設定に拒否され、本人受入は未確認。
