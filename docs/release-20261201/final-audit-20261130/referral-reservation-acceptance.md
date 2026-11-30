# 紹介の未使用予約枠・計測の追加修正

実装コード `44084fae62ad40048038eae97e9d96a04c6e59aa`。この差分はPR132の後続。元の37機能・40採用項目・75指摘を削除せず、R-09の開発残を追加で処理する。本番への適用、紹介受付、予算設定は実行していない。

## 改修前後

紹介の7日体験が終了しても、使われなかった仮予約額を安全に戻す運営処理がなかった。`lib/referral/budget-release.ts` と `scripts/referral-reservations.mjs` に、承認済み方針、dry-run、変更検知digest、明示apply、原子的な一度だけの返却、監査を追加した。

対象は明示的な `referral_extension_only` の生成枠予約であり、通常Plusや基本Freeの全AI費用を保証する予算ではない。実請求の照合、Stripe返金、現金の返却ではない。使用済み生成は実費推定まで減額せず、予約時の上限額を残す。通信不明、処理中、不完全なusage、数値不整合、法的保留は返却しない。7日間の権利を短縮せず、永久装飾・usage証拠を消さない。

返却後の古いgrantを使った新しい生成はserver側で拒否する。承認された保持処理も、未返却予約は保持し、全返却・closed確認済みのgrantのみ期限条件で整理できる。装飾権利は別データのため残る。

PR131で接続した紹介成立・装飾操作の計測は、その後さらに、profile IDが有効な分析用UUIDかつFirebase UIDと別である場合だけ送るよう保護を追加した。本文、メール、紹介token、Firebase UIDを分析属性へ送らない。実PostHog着信は別の受入であり、合成試験を着信実績にしない。

## 運営の確認手順（現在は未実行）

1. 紹介の予約上限・価格・既存台帳を確認する。`config/referral_budget_release` は `approved=true`、`enabled=true`、`scope=referral_extension_only`、承認者と承認日時が必要。未承認/停止中は処理しない。新規受付とは独立する。
2. 非公開のgrant hashを運営端末で指定し、`node scripts/referral-reservations.mjs <grant hash>` を実行する。出力がheldなら原因を調べ、状態を捏造して通さない。plannedの場合は元のJST月、返却額、残す上限額をレビューする。
3. レビュー済みdigestについてのみ、`CAMELLIA_OPERATOR_CHANGE_APPROVED=true` と `--apply --digest=<digest> --approver=<operator>` を明示する。途中で台帳・方針が変われば再dry-runが必要。
4. 監査、月別reserved/released、grant返却マーカー、永久装飾の残存を確認する。不明な請求は別途照合する。CLIは自動定期実行へ登録していない。

## 検証範囲

ローカルの実Firestore transactionで、未承認・対象違い・有効な権利・dry-run無変更・digest不一致・保留・並行apply・二重返却防止・装飾残存・返却後生成拒否・上限額保持・不明/処理中/欠落usage・不正費用・停止・保持削除を試験する。金額・アカウントはfixture。実請求、実Gemini、本番変更、実ユーザーの削除を行う試験ではない。

最終のコマンド結果と実行ログは `evidence/referral-reservations/` を参照。Previewの本人受入と本番判定は独立し、総合判定は引き続きNO-GO。

最終再実行：lint/typecheck、73/73 unit suites、21/21 Firestore suites（新transaction 20項目）、buildは全てPASS。証拠のsourceは上記commit。
