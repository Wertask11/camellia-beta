# Plus契約条件の接続（2026-12-01）

実装source：`dc1c0c0690ecc18bb88cedb8cb22694284d4ab84`。前段のruntime readerはPR136（head cc8404580dd84c3d65f0f89dac1271199ad20756）でCI / Vercel SUCCESSを確認。固定Previewはまだ c32465be、Production / mainは930c0d8。本ページの候補を本番の実績とはしない。

## 改修前後

前段は保存済みの契約条件を読むquota/context側だけだった。今回、新規購入の条件提示→本人確認→Stripe Checkout→署名Webhook→同じ不変条件の保存→runtimeへ接続した。月500円以外の業務上限を選んでいない。テストの32回・2件・12文字は合成値で、提案値や本番設定ではない。

* 認証済みmembershipは、承認済みの回数・文脈範囲・条件版と価格/modeに結び付いたdigestだけを公開する。承認者・会話・UIDはquoteに含めない。現在のモデル単価の有効性/原価拡張承認も必要。
* 申込前に本人へ日次上限、JST0時切替、YURA/Lactone共通、直近何件・各何文字かを表示。確認画面の条件は固定し、途中更新では新しいquoteへ勝手に入れ替えない。古いquoteは支払い作成前に拒否し、エラーへfocusする。
* privateのmode別conversation_contractsにowner/Auth作成時刻/customer/price/条件/承認証跡/digestを保存。Stripeへ渡すのは無作為なcontract IDだけで、会話・Checkを渡さない。
* 同じintentとStripe idempotency keyを再利用。結果不明を24時間経過だけで新規契約へ作り直さない。旧条件未確認のopen sessionや条件変更中の旧sessionは運営照合待ち。実Stripe側で確認して期限切れと判定されたsessionだけ新intentへ進める。
* 署名に加えcanonical paid invoice→canonical subscription→元の完了済みCheckout sessionのowner/mode/contract/subscription一致を確認する。metadataだけの付け替え、owner違い、snapshot値の書換え、pointer欠落を拒否する。
* 更新にも元のsnapshotを適用。新しいoperator offerで既存契約を変えない。新規受付停止後もWebhook/Portal/支払済み期間を保ち、既存運営/紹介権利も前段のreaderで保護する。
* personal profile削除と財務管理を分離。契約snapshotは未承認の自動保持削除の対象に追加しない。法的保存期間は決めていない。

## 運営手順（未実行）

1. Plus上限・文脈の数値と条件版を運営が決定する。無料30回、Privacy最大8件/各500文字を保護する。approvedBy/approvedAtを付けたconversationPolicyをprivateな承認JSONへ入れる。秘密情報・本人記録は入れない。原価単価は別の既存ai_observation承認へ登録する。
2. `node scripts/billing-config.mjs --validate ./private-approved-billing.json` はローカル検証のみ。Firebase資格情報も不要。値欠落・不正なら拒否する。
3. 運営承認後の `--approve` は条件を保存しても新規受付をOFFに保つ。`--enable` は別操作。ここでは両方とも実行していない。環境フラグの変更もしていない。
4. 実Stripeテストモードで新規購入→Webhook→権限/回数→更新/失敗→解約→返金→記録削除後Portalを受入する。テストとliveの顧客・snapshot・台帳を混用しない。
5. 結果不明のCheckoutはStripeの対象customer/sessionを読み、完了ならWebhook、openなら元の確認条件、expiredなら再申込。新しいsessionを手で量産しない。
6. 本番化は別の明示承認。`--stop` は新規受付を止める。既存WebhookとPortalは止めない。

## 証拠と限界

lint / typecheck / 76 unit suites / 23 emulator suites PASS。新規の66 assertionsは、実ローカル取引と通常ユーザーのRules拒否、署名付き合成Stripeを通した契約・日次枠・更新を含む。8画面幅のactual PlusOffer/clientで同意・固定quote・更新時復旧・Escape・横overflow無しを検証した。profile削除はemulatorでの模擬で、実アカウントの全記録削除/支払い管理を代行していない。

[evidence/plus-contract](evidence/plus-contract) に全ログと画像。Stripeの実テストモードへの通信、本人ログイン、実Push、PostHog着信、本番Rulesは未検証。R-05の新契約writer/runtime接続はローカル実装済みだが、未決定値・原価実請求・実受入は残る。紹介の業務条件も未決定のまま。正式公開のNO-GOは維持する。
