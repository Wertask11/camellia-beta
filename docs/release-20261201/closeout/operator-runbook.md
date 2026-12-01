# 残作業の実行手順（設定・秘密値は管理画面だけ）

通知受信とStripe test購入/Plus反映/解約/返金は本人確認済み。再度その成功を取得する作業は追加しない。数値承認は [approved-decisions-20261201.json](approved-decisions-20261201.json)、実操作は [preview-acceptance.md](preview-acceptance.md)。以下は未了の設定・受入・承認だけ。

|ID・担当/権限|URL・操作画面|手順・決定内容・推奨/根拠|成功条件・リリースへの影響|
|---|---|---|---|
|B01 運営＋Firebase担当 / private config更新権限|https://console.firebase.google.com/project/emusch-2a111/firestore/databases/-default-/data → camellia_admin/release_phase1/config/billing_test と billing_live|既存の正しいPriceは維持し、承認済み `approved-plus-policy.json` のconversationPolicyを担当者が組み込む。test/liveを混ぜず、既存のimmutable契約は書換えない。新規受付はOFFで検証する。`node scripts/billing-config.mjs --validate ./approved-test.json --mode test` → 明示承認後のみ同script `--approve ... --mode test`。CLIは新規受付OFFで保存。60/8/500の承認済み案、仮定原価は一括表参照|新規quoteに60/8/500、既存契約は元条件。Free30継続。数値の再決定は不要、実配置が未確認|
|B02 運営/紹介・デザイン・原価担当 / campaign config権限|同Firestoreのconfig/referral、tree_decoration_catalog、ai_observation。既存装飾の実物はrepo public/decorations/camellia-blossom.svg|月5000円、100円/特典予約、追加30回/7日、12/1〜1/1 JST、4人目も新規7日、過去試用者重複不可は承認済み。既存の椿の花の採用は追加回答で承認済み。既存catalogへ同じassetがあれば既存IDを再利用し、他の取得済み装飾を上書き・削除しない。まだ無いのは `approvedThresholds.value/retention/cost` の数値・単位・根拠、各開始承認。勝手に0やテスト値1を入れない。価値/継続の基準は実測の母数・期間と一緒に決め、原価は100円の予約と月5000円を超えないよう現在単価で照合。設定はscripts/referral-config.mjsの全必須欄を満たす。正式開始承認まで--startを実行しない|実新規登録に7日、紹介者に永久選択権、重複付与なし、停止で既得権維持。未承認欄のまま受付すると不正な業務判断になるためNO-GO|
|B03 会計/法務・運営 / 保存義務の判断権限|https://camellia-beta.vercel.app/privacy.html §8 → 実際の帳簿区分と会計担当の確認|会計確認済みとの本人回答を受領。具体値がまだ無いため、確認済みの支払い7年/長期区分、請求/返金/契約snapshotの起算点、法務hold、再送marker/監査/通報/identity hashの必要期間をデータ種別ごとに受領して照合。30/90日は承認済みだが、これを法的判断の代用にしない。サービス終了後6ヶ月の対象と法的例外も整理|「どの記録を、どの根拠で、いつから何年」が確定。未確認の自動消去は禁止。推奨は法定最小期間＋必要性レビューで、7/10年を一律にしない|
|B04 Firebase運用担当 / 認可されたAdmin実行環境|上記Firestore config/retention、retention_audit。管理手順はfinancial-retention.md|日次回数/率制限等の期限後90日、共有期限後30日を対象schemaに合わせる。delivery等にexpiresAtが無いものは承認したcreatedAt起算を使うか、起算点を確定するまで保留。AI未照合/配送unknown/法務hold/未使用予算は保持。`scripts/retention-policy.mjs --validate` → 承認保存 → `node scripts/retention.mjs <collection>` dry-run → digest/対象確認後のみapply。財務は専用CLI。担当/日次実行記録を定め、100件cursorの続きを確認。schedule/TTLを勝手に追加しない|専用データの実削除と保留、audit、再実行、pauseが一致。期限欄だけでは成功としない。旧unscoped/100件超provider履歴は分類確認の別レビューまで保全|
|B05 本人・既存Moderator/店舗担当 / 実アカウント|固定Preview https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/|preview-acceptance.mdの未実施ACだけをまとめて操作。受信と4つのStripe確認済み操作は再試験必須にしない。担当を偽装しない。実店舗が無ければ登録したことにせずBLOCKED|未確認の共有発行/匿名閲覧/取消、紹介成立、同期/削除後管理、2IDと権限等の結果が届く。結果まで受入をPASSにしない|
|B06 店舗情報担当 / 公開情報の確認・管理入力権限|既存Place運営画面、各21件の公式URL（旧公開結果はfinal-audit-20261130/evidence内）|構造化price/duration/opening/bookingの根拠を公式情報で確認し、確認日/出典付きで入力→審査。無い情報は不明、予約不要や無料を推測しない。既存の写真なし独立紹介を無許可提携へ変えない|条件検索で実際に希望に合う候補を提示できる。架空の補完をしない。独立紹介21件/提携0の旧実測と、新規実店舗受入は別|
|B07 Firebase責任者 / Rules閲覧、IAM/既存claim/scopeの確認|https://console.firebase.google.com/project/emusch-2a111/firestore/rules 、https://console.cloud.google.com/iam-admin/iam?project=emusch-2a111|実配置のcamellia_admin除外と他人のcamellia_users拒否をsecurity/README.mdへ照合。tests/fixtures/schoolpark.firestore.rulesは本番用deployではない。必要なら現行Rulesを保存して差分だけ承認。既存Moderatorと店舗scopeを確認。新claimを付与しない|実配置と認可境界が一致。emulatorの合格だけで配置確認としない。今回#141はRulesの変更不要|
|B08 分析担当 / PostHog594848 read権限|https://us.posthog.com/project/594848/insights とイベント検索|新しい固定PreviewでAC16の操作→対象eventとbuild_sha/deploymentを照合。testの購入をlive売上へ混ぜず、本文等の非送信と重複排除を確認。12/1読取のcheck_completeは0行で新SHA着信未確認。既存Insightsは編集しない|新しい版の実着信を確認。D7/D30・転換率の数値を捏造しない。未着信を合格にしない|
|B09 Google/Firebase契約・原価担当 / 実プロジェクトの課金閲覧|https://aistudio.google.com/usage 、https://console.cloud.google.com/billing?project=emusch-2a111 → 該当プロジェクト/モデル|無料/有料APIの実契約、primary/fallback両モデルのinput/output/thinking/cache単価、通貨、確認日/期限を確認しai_observationへ承認。7日見直しを比較案とするが未承認期限は入れない。500円から税/Stripe/基盤費を除く。60回×30日で1800回、仮定0.02円/回=36円、0.2円=360円、2円=3600円。実測ではない|有料条件に見合う原価保護が実設定される。推定と実請求を区別。不明usage/請求は保全。Freeの既存30回を止めない|
|B10 運営＋開発 / merge・Production操作承認|https://github.com/Wertask11/camellia-beta/pulls 、https://vercel.com/school-park/camellia-beta/deployments|下記統合手順の最終head/CI/Preview受入を確認→main merge/Productionコード反映の明示承認。Rules・新規課金・通知一般配信・紹介受付は別に承認する。既存flagsを勝手に変えない|mainとProductionの実SHA/Ready/全機能smokeが一致。承認前の本番操作はしない|
|B11 Stripe運営担当 / live設定・実支払い承認|https://dashboard.stripe.com/ → liveの事業者設定/Products/Developers-Webhooks/Customer portal。VercelのProduction環境変数画面|test成功は確認済み。liveの利用可能状態/本人認証/500JPY月次Price/署名secret/Portal/戻り先を確認。鍵は管理画面だけ。live承認設定はtestをコピーして誤modeにしない。実決済は別途明示承認後に専用手順で行う|実live購入→署名Webhook→契約条件→解約の受入。現時点でKYC未完と断定しておらず、liveの実配置・実決済は未確認。テスト成功を本番成功へ置換しない|

## 定期運用・保持の注意

通知配信を新たに開始しない。受信済み設定を壊さず、全配信停止/購読削除/unknown配送の手順は既存runbookを使う。本人の通知停止後に不明配送を盲目的に再送しない。

既存expiry jobは毎回dry-runとdigestを要する。日次の担当実行を採用する場合は、結果・保留・次cursor・監査の記録を残す。承認なしに自動applyするCronへ変更しない。Firestore TTLは対象フィールドがあるだけで有効にならない。実TTL policyの配備と削除結果を別に確認する。

サービス終了時は終了日を承認し、法的例外を分離→個人archive/共有/通知を停止・削除→通報/財務等のreview対象と保持を照合→6ヶ月以内の完了証跡を作る。現在の稼働サービスに架空の終了日を設定しない。

## 承認と秘密情報

このファイルのコマンドは運営が承認した担当者が実行する手順。今回実行済みという意味ではない。`CAMELLIA_OPERATOR_CHANGE_APPROVED=true` は業務承認の代わりにせず、承認済みの操作だけに使う。service account、Stripe key、Webhook secret、VAPID秘密鍵、カード、tokenはチャットにも報告書にも載せない。
