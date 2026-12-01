# 財務原本の保持・削除：今回追加した処理

対象はPR140後のmode別ローカル財務記録。既存の19コレクション用 `expiryCleanup` は改変せず、未対応だった契約snapshot・顧客対応表・請求receipt等を別の明示レビュー処理で補う。通常のアプリ操作、ビルド、Cronからは呼び出さない。

## 開発で解消した差異

- `financial_test` / `financial_live` の承認ポリシーを検証できる。期間の既定値は無い。起算点は運営・法務が確認した精算/案件終了日時 `approvedClosureAt`。法的根拠、法務承認、期間、担当者・日時が無ければ保全する。
- 対象はmode別の `billing_*_events/receipts/customers/confirmations/conversation_contracts/analytics_outbox` と本人の `billing_*_account/subscription/checkout_intent/analytics_preference` だけ。最大50件を具体的な非公開レビューJSONで指定する。任意パス、個人archive、永久装飾、Circle、未分類の旧unscoped財務原本は拒否する。
- 同じmodeの新規申込停止と、Stripeの読取による状態確認が必要。稼働契約、未処理Checkout・請求、紛争、未完了/不明な支払い、100件を超えて履歴が不完全な顧客は自動判断しない。
- 所有者・customer対応・mode、本人による精算/法務案件の終了確認、部分返金review、法務hold、保持hold、期限経過を確認する。親の対応表や契約管理だけを消して請求/outbox等を孤児化しない。
- dry-runは対象本文やUIDを出力せず、件数、対象hash、保留理由、digestだけを返す。applyはポリシー/対象updateTime/関連記録/Stripe状態が同一のdigestである場合のみ実行する。
- 削除と監査・最小限の再処理防止markerは同じFirestore transaction。古い署名済みWebhookで原本を再作成しない。精算終了より後の新たな返金等は古い再送として黙って捨てず409で運営確認に回す。
- 再実行は新しいdry-runが必要。古いdigestの再利用は拒否、新しい「対象なし」のdigestは0件処理となる。対象変更を無視して強行しない。

## 操作手順（本番では今回未実行）

資格情報は権限のある担当者の実行環境だけに置く。チャット・commitへ渡さない。

1. 法務/会計担当がデータ区分・法的起算日・保持期間・保留を確定する。年数を「7年」等へ自動補完しない。テストmodeとliveを混ぜない。
2. 保持ポリシーの例（値は説明であり採用値ではない）：

   `financial_test: { retentionMs: <承認した整数ms>, anchor: "approvedClosureAt", legalApproved: true, legalBasis: "<確認した法令・対象帳簿と起算点>" }`

3. `node scripts/retention-policy.mjs --validate ./reviewed-policy.json '<担当者>'` は接続せず検証する。承認後のみ `CAMELLIA_OPERATOR_CHANGE_APPROVED=true node scripts/retention-policy.mjs --approve-json ./reviewed-policy.json '<担当者>'`。これは既存pausedを解除せず、scheduleも開始しない。
4. 新規申込を止めた対象modeで、Stripe側も同時に契約・会計操作をしない作業時間を確保する。精算・法務案件・部分返金を閉じた対象だけ、`path, ownerUid, customerId, closedAt, financialReconciled, legalCaseClosed, refundReviewClosed?` の配列を非公開JSONへ記載する。Stripe原本を削除・解約するコマンドではない。
5. `node scripts/financial-retention.mjs ./reviewed-targets.json '<担当者>'` → dry-run結果を確認。保留理由を解消せず削除済みとしない。
6. 担当者が対象・保留・件数を承認した場合のみ `CAMELLIA_OPERATOR_CHANGE_APPROVED=true node scripts/financial-retention.mjs ./reviewed-targets.json '<担当者>' --apply --digest=<確認したdigest>`。
7. Firestoreの原本不存在・`retention_audit` の件数・再送防止markerを照合する。変化時は `RETENTION_PLAN_CHANGED`、停止中は `RETENTION_PAUSED`。再試行はdry-runから。
8. 緊急停止は `CAMELLIA_OPERATOR_CHANGE_APPROVED=true node scripts/retention-policy.mjs --pause`。秘密を出さず保留件数/理由を記録する。自動再送しない。

## 未承認・未接続を区別する

- **未承認**：財務の法的区分と期間/起算点、再送防止markerと監査の最終保持期間。minimal markerは対象hash/mode/終了日/処理日だけで、UID・customer・会話本文を保存しない。未承認の自動削除はしない。
- **運用未接続**：実プロジェクトでのポリシー適用、専用データでのdry-run/apply/監査の受入、定期運用の担当と実行記録。今回の試験はdemo emulatorだけ。
- **分類待ちで保全**：modeを確定できない旧unscoped財務データ、provider履歴が100件を超える対象。推測でtest/liveへ分類せず、会計担当の対象明細と別レビューを要する。汎用削除CLIで迂回しない。
- **範囲外で保全**：Stripeそのものの顧客/会計帳簿、Firebase Auth閉鎖、通報等の法務案件。個人記録削除やこのCLIで消したとは報告しない。

ロールバックはこのWebhookのmarker読取を残す。apply後に旧バージョンへ戻し、遅延Webhookで原本が復活する状態にしない。削除原本を自動復元するrollbackは無い。法的保全データを誤削除しないため、最初に法務承認・dry-run・停止・状態再照合を必須にしている。
