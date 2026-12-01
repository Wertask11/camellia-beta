# Stripe mode別の承認・本番権利・管理画面

2026-12-01。実装source `75cbd7be51b0d1180988c21bec4c42bfcd4b223f`。新規購入modeを限定したPR139（b741b4877c55266831b62cb1855bc176923b4366）はCI/Vercel SUCCESS。その後の独立差分。

## BIL-16：承認設定が共通

台帳をtest/liveに分離しても、`config/billing` に承認できるPriceが1件だけだった。Previewのtest Priceを設定すると、同じFirebaseのProduction live承認と衝突し得る構造だった。実際の本番設定を書き換えて再現していない。

新規の `config/billing_test` と `config/billing_live` をreadiness、Checkoutサービス、Webhook transaction、membershipで共通のreaderから読む。scoped文書が存在すればOFF/不正も含めそれを優先し、legacyのONへ戻さない。modeの一致も確認する。scoped文書が無い場合だけ旧 `config/billing` を読み取り互換で利用する。既存configを自動で一括移行/削除しない。

CLIの書き込みは `--mode test` / `--mode live` を必須とした。`--approve` は対象modeへ保存して新規受付OFF。`--stop` は必要なら旧承認を対象modeへ追加コピーし、enabledだけOFFにしてWebhookの条件を保つ。`--enable` も既存承認のコピー/更新を対象modeだけへ行う。反対modeと旧文書を変更しない。keyのmode、500円のPrice承認、policy/単価承認を確認する。実コマンドを本番へ実行したものではない。

## BIL-17：Productionでtestキーのときの誤表示/参照

Productionにtestキーが設定されると、確認済みの本番Plusを読まずにFreeと扱う経路と、sandboxの顧客Portalを開く経路があった。新規購入を拒否するだけではこの不整合は解消しない。

Productionの確認済みmode付きlive台帳から、既存Plusと契約条件を維持する。daily quota/contextも同じlive契約を読む。liveパスへ誤ったmodeのレコードが入っても有料権利を付けない。Productionのtestキーでは管理画面を開かず、誤ってsandboxを解約して本番契約まで解約したように見せない。正しいキーの復旧は運営作業で、ここでは変更していない。Previewで本人が既存契約を管理する経路は新規購入のガードと分離する。

membershipは公開可能なbillingModeのenumだけを返し、test時のPlus画面へ「テスト決済・実請求なし」を表示する。キー・customer ID・UIDを画面/分析へ出さない。

## 運営の移行手順（未実行）

1. 旧承認文書を非公開で控え、実際のtest/live Price IDと500円/月/JPYを別々に確認する。稼働中の契約があるPriceを別IDへ切り替えない。このMVPは各mode現在のPrice1件を対象とする。
2. 運営が決めたPlus上限/文脈を含む承認JSONを各mode用に準備。新しい数値をこの差分は選んでいない。元のJSON/キーはチャットやGitへ送らない。
3. `node scripts/billing-config.mjs --validate ./approved-test.json --mode test` はローカル検証のみ。mode違い、条件欠落は拒否。
4. 運営承認後、`--approve ./approved-test.json --mode test` と `--approve ./approved-live.json --mode live` で追加設定する。どちらも新規受付はOFF。旧 `config/billing` は削除しない。
5. Previewはtestキーとtest Priceだけを設定し、必要な独立公開承認を確認してから `--enable --mode test` を運営が実行する。購入/更新/失敗/解約/返金/記録削除後Portalを実Stripe test-modeで受入する。
6. Productionはliveキー/Price。運営がGo判定と本番課金開始を承認するまで `--enable --mode live` や本番フラグ変更をしない。停止は `--stop --mode test|live`。新規共有は別のpartner_sharing承認も確認し、発行済みリンクの閲覧/取消は保持する。
7. 初回scoped承認利用後のrollbackには、このreaderと本番権利/Portal保護を残す。旧readerだけへ戻すと新承認を読まず旧価格/停止状態へ戻り得る。新契約snapshot readerとv4 archiveの互換floorも別に維持する。

同じFirebaseのpersonal records、Circle、紹介・通知台帳全体を分離したものではない。専用テストIDを使い、一般ユーザーへの配信/紹介受付や本番データの削除は実行しない。

## 証拠

lint/typecheck/77 unit/25 emulator/build PASS。新規21 assertionsはdistinct test/live Priceを同時承認→両Checkout→testだけ停止→両modeのpaid webhook/元条件保存→本番キー誤設定でも確認済みlive権利/contextを保持→誤Portalを拒否→legacy fallback/明示OFF/不正mode→通常userのconfig read/write拒否を実ローカル取引で確認。provider/adapter/Authは合成で、実Stripe署名/テスト決済の受入ではない。前段66 assertionsでは署名付き合成Stripe canonical/session照合を別に検証した。

actual PlusOffer/clientの8幅も再実行し、test表示、同意、固定quote、更新時の復旧、focus/Escape、横overflow無しを確認。初回のunknown型を厳格化しtypecheck/lintを修正して再実行。証拠は[evidence/billing-mode-approval](evidence/billing-mode-approval)。
