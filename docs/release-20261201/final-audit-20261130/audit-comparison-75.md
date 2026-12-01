# D/E. 旧75指摘の全件追跡

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。

旧指摘は2026-11-26のbfd78a1。過去PASSや古い脆弱性数を今回の結果として再利用しない。

|ID|旧優先度|旧指摘|今回判定|今回の根拠/残課題|
|---|---|---|---|---|
|REL-01|P1|固定Previewと本番が別系統|残存/範囲制限|main/prodは930c0d8。新候補のHobby関数超過は13→12へ修正しVercel build成功。固定Previewの本人受入が残る。古いRCのコードを盲目的にmergeしない。|
|REL-02|P2|運用資料・40項目表が現コードより古い|残存/範囲制限|今回37機能・40項目・旧75指摘を再作成。各証拠のSHAと合成/本番を区別。|
|SEC-01|BLOCKER|本番依存にRSCのCritical警告|mainの既存改善を再確認・実環境範囲に制限|#120のReact19.2.9でmainでもCritical0。今回監査で再確認、旧Criticalを残存と誤記しない。|
|SEC-02|P1|High依存16件と残る中低リスク|残存/範囲制限|追加更新でHigh8→0、Moderate14/Low5は残存。High解消と全リスク解消を区別。|
|BIL-01|P1|運営承認を通さずCheckoutが作れる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-02|P1|Stripe test/liveの顧客・権利・台帳が共通|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-03|P1|個人記録削除後にPortalへ進めない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-04|P1|新規受付停止が既存契約処理まで止める|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-05|P1|購入前に実Stripe Priceの金額・通貨・周期を照合しない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-06|P1|既存Plusにも別の購入セッションが作れる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-07|P1|Checkoutセッション作成に冪等キーがない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-08|P1|新Stripe形式の返金を無視する|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-09|P1|他商品のUSD請求を200で無視できない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-10|P1|解約予約済みでも自動更新と表示する|mainの既存改善を再確認・実環境範囲に制限|#120で予約解約表示を改善済み。新候補の実Portal受入は未実施。|
|BIL-11|P2|解約予約の取消イベントを無視する|mainの既存改善を再確認・実環境範囲に制限|#120の解約予約取消対応を維持。署名/順序の合成試験と実契約は別。|
|BIL-12|P1|支払い完了の戻り先に反映待ち・再照会がない|mainの既存改善を再確認・実環境範囲に制限|#120のPlusReturnNoticeはserver確認を最大12回実施。実決済の戻り経路未受入。|
|BIL-13|P2|プラン確認失敗時にFreeバッジを出す|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|BIL-14|P2|購入前確認の版・同意をサーバーに保存しない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-01|P1|停止・認証失敗・通信失敗がすべて準備中になる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-02|P2|token取得失敗が例外捕捉の外|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-03|P1|不一致のVAPID鍵ペアでも準備確認を通る|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-04|P2|鍵更新後も古いPush購読を再利用する|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-05|P2|通知登録がアカウントにつき1端末だけ|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-06|P2|頻度変更と配信再実行で日1回上限を超える|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-07|P2|Pushの401/403等の理由を失う|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|NOT-08|P2|登録済み/OS許可/端末状態がUIで確認できない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|SHR-01|P1|既存Plusの共有が新規決済受付と連動する|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|SHR-02|P2|Place停止後も共有リンクから古い説明を読める|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|SHR-03|P2|共有履歴が最新30件で止まる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|SHR-04|制約|取消・期限切れは開いた画面から自動消去しない|残存/範囲制限|新しいreadは取消/期限/元Place停止を検査。既に開いた画面・転送/保存された内容は回収保証しない。|
|REF-01|P2|入場招待とPlus紹介が同名で別経路|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-02|P1|確認済みメールIDだけでは紹介できない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-03|P2|紹介リンクの履歴・取消・期限管理が未接続|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-04|P2|有料契約との重複確認が抜ける|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-05|要決定|月3件超の新規側特典がdeclineに固定されている|残存/範囲制限|4人目の新規側特典は現スクリプト例ではdeclineだった。新CLIは値を自動採用しない。既存本番の承認は未照合。|
|REF-06|P2|登録に10分超かかると特典取得が失敗し説明がない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-07|要確認|両方Plus7日という資料と実付与が異なる|残存/範囲制限|既決定は新規側7日・紹介者は永久装飾選択権。旧手順の両者7日の見出しを訂正。公開Termsの期間/デザインと最終承認照合が残る。|
|REF-08|P2|永久装飾が100件より先へ進めない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|REF-09|P2|月予算は実費ではなく固定予約で消費される|残存/範囲制限|PR133で承認方針・dry-run/digest・原子的一度だけの予約枠返却・監査を追加。既知使用分は上限を保持し未知usageは保留。全AI費用保証/実請求照合ではなく実運営受入は未完。|
|REF-10|P2|新紹介UI/成立/装飾の計測が未接続|残存/範囲制限|PR131でリンク/成立/装飾成功を接続し、成立はserver random receiptと原日時で冪等送信。生UIDは抑止。実PostHog着信は未受入。|
|AI-01|P1|ログイン済みFreeは日30回が適用されない|mainの既存改善を再確認・実環境範囲に制限|#121でログインFree30/JST日を実装済み。member-free-limit emulatorで再実行。既存Plusを勝手にFree枠へ落としていない。|
|AI-02|P1|紹介専用AI枠が通常UIから使われず原価制御も分かれる|残存/範囲制限|本人選択の追加AI laneをclient→serverへ接続しretry/reloadも保持。ただし既存Plus基本laneの原価が紹介予算へ全算入される仕様ではない。上限の承認が必要。|
|AI-03|P2|承認済み単価の古さを検出しない|残存/範囲制限|追加枠は承認単価の明示validUntilが必要。通常観測の見積は実請求でない。全単価の実価格照合は未受入。|
|PLC-01|P2|未登録でも保存ボタンが出てログインエラーになる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|PLC-02|P1|公開14件の構造化条件が全件未登録|残存/範囲制限|本番は14→21件。全21件でbudget/durationMinutes/weeklyHours/reservation未登録。未知条件を一致にせず、公式再確認の作業が残る。|
|PLC-03|P2|公開14件に地図リンクが1件もない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|PLC-04|要確認|Plusの個別化とFreeとの差が限定的|残存/範囲制限|Freeは事実比較、Plusは本人許可の希望による理由づけ。深い個別化が十分な価値か未測定、会話拡張も条件未決定。|
|PLC-05|P2|絞り込みは読込済みカタログだけ|残存/範囲制限|一覧は20件/ページ。既存UIも読込済みだけと明示するが全カタログの条件検索ではない。続き確認が必要。|
|PLC-06|P2|一覧から詳細を開いても最新公開状態を取り直さない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|DAT-01|P1|保持期間の起算点が説明と違う|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|DAT-02|P1|未照合のAI使用量を削除できる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|DAT-03|P1|長い1会話で個人記録全体の同期が止まる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|DAT-04|P2|保持削除の対象が一部コレクションだけ|残存/範囲制限|追加の運用コレクションをallowlist化し保留/承認/CASを保護。identity/billing/permanent rightsは自動削除対象に加えていない。全データ種類の本番保持ジョブは未受入。|
|DAT-05|制約|個人記録の削除はAuth閉鎖や契約解約ではない|残存/範囲制限|個人記録削除≠Auth閉鎖≠Stripe解約。Portalは削除後も本人確認だけで利用する修正。完全閉鎖は本人確認付き運営対応。|
|DAT-06|制約|exportは端末の個人記録が中心|残存/範囲制限|exportは端末の私的記録。Circle/店舗監査/決済等を含む全サーバーデータの開示は別手続。|
|FOR-01|P1|保存済みcardIdを表示に使っていない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|CIR-01|P2|個人記録削除後の残存投稿を操作する導線が弱い|残存/範囲制限|投稿管理は既存の自分の投稿/コメント入口。個人記録削除後の再準備と実操作を今回受入していない。|
|CIR-02|P2|Foreground pollingのFirestore read負担|残存/範囲制限|foreground pollingのreadsは残る。実利用数・請求未取得でFirestore費用の最適化完了とはしない。|
|ANA-01|P2|初回購入と継続更新が同じ転換イベントになる|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|ANA-02|P1|課金Outboxの実配送・同意連携がない|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|ANA-03|P1|課金側と画面側で利用者の識別子が違う|候補コード修正・本番受入待ち|該当する候補コードと自動試験で修正を確認。関連する実Stripe・実端末・実認証の受入はまだ行っていない。|
|UX-01|改善済み|画像失敗時の非表示をPR118で追加|mainの既存改善を再確認・実環境範囲に制限|#118の画像失敗時fallbackを維持。紹介には写真が無いことを架空画像で補っていない。|
|UX-02|改善済み|気分ラベル・Google案内・Discover分割を改善|mainの既存改善を再確認・実環境範囲に制限|#118の気分・Google案内・Discover分割を維持。|
|AUTH-01|制約|メールID・Google単独IDからの追加連携が制限される|残存/範囲制限|既存email/GoogleからLINE等の追加連携に制約。別アカウントの私的記録を勝手に統合しない。|
|GATE-01|GATE|今回UIが止まった本番reasonは未確定|残存/範囲制限|UIの包括エラーは修正したが、本番の個別reasonはログ/認証済み診断が無いため未特定。|
|GATE-02|GATE|実Stripeの購入から返金まで未受入|残存/範囲制限|実Stripeテスト購入/更新/失敗/取消/返金/記録削除後Portalは未受入。|
|GATE-03|GATE|実端末のPush許可・配送・停止が未受入|残存/範囲制限|実OSのPush許可/購読/受信/停止は未受入。|
|GATE-04|GATE|最新SHAの実認証・複数端末同期・削除が未受入|残存/範囲制限|過去のAndroid/LINE/email確認を新SHAの合格へ流用しない。|
|GATE-05|GATE|最新SHAの2アカウント/Moderator/店舗連携は未受入|残存/範囲制限|過去の2人Circle確認を新SHAのModerator/Place受入へ流用しない。|
|GATE-06|GATE|本番Firestore Rules/IAM/claimsの実配置未照合|残存/範囲制限|emulatorでRules境界PASS。本番Rules・IAM・claimsの配置は参照権限がなく未照合。|
|GATE-07|GATE|実Geminiの品質・token・実請求が未照合|残存/範囲制限|本番の未登録返答2例を観測、Lactoneでgemini確認。20ペア品質/token/単価/請求は未照合。|
|GATE-08|GATE|PostHog実着信とファネルが未照合|残存/範囲制限|594848のproduction host実着信は確認。新候補のタグ/課金/紹介の着信とJSTファネルは未受入。|
|GATE-09|GATE|紹介掲載と実店舗提携の受入を分ける|残存/範囲制限|公開紹介21件と正式提携0件を区別。提携0を独立紹介型Placeの公開阻害要因にしない。|
|GATE-10|GATE|実OS/読み上げ/低速本番の受入不足|残存/範囲制限|6幅の合成ブラウザと実応答中継を確認。実OS/読上げ/低速本番は未受入。|
|GATE-11|GATE|未決定値/販売案内の運営確認|残存/範囲制限|現本番の承認設定を読めず、未決定値と公開契約の一致を保証できない。|


## 各指摘の旧原因・必要受入・対象ファイル（現在判定は上表）

### REL-01 — 固定Previewと本番が別系統

旧監査の原因記録（現在も存在すると断定しない）：固定ブランチ408073f6、本番main bfd78a1。旧PR84〜104はOPENで、旧候補のStripe分離/削除後管理/保持保護等が現mainにない。別の実装のPreview合格を本番へ流用できない。

受入条件：最新mainを基準に競合/重複を整理し、同じ候補を固定Previewで受入

対象：`lib/billing/stripe.ts`, `lib/server/retention.ts`

### REL-02 — 運用資料・40項目表が現コードより古い

旧監査の原因記録（現在も存在すると断定しない）：旧資料には実店舗0、配信driver未接続、Stripe未接続等が残る。現在は紹介掲載14件、Web PushとStripe接続あり。逆に旧候補で修正済みの保護は現mainにない。

受入条件：各表にSHA/確認環境/日時を固定し、履歴と現状を分ける

対象：`docs/release-completion-20261110/release-completion-report.md`, `docs/release-setup-ja.md`

### SEC-01 — 本番依存にRSCのCritical警告

旧監査の原因記録（現在も存在すると断定しない）：npm audit --omit=devでCritical 1。react-server-dom-webpack 19.2.6が認証不要RCE/DoSの対象範囲に入る。実サービスへの攻撃・到達性検証・侵害調査はしていない。

受入条件：React/RSC等の整合した修正版へ更新し回帰。実行経路も棚卸しし、本番の旧依存を解消

対象：`package.json`, `package-lock.json`

### SEC-02 — High依存16件と残る中低リスク

旧監査の原因記録（現在も存在すると断定しない）：本番依存の集計はCritical1/High16/Moderate18/Low3。ツール由来の推移依存も含むため、すべてが公開APIから悪用可能とは限らない。全パッケージ/アドバイザリは別表へ省略せず保存。npmのfirebase旧版へのfix提案をそのまま強制適用しない。

受入条件：直接/推移/ビルド専用/実ランタイムを分けて更新と到達性を確認

対象：`package-lock.json`

### BIL-01 — 運営承認を通さずCheckoutが作れる

旧監査の原因記録（現在も存在すると断定しない）：画面のmemberStatusはconfig/billingを確認するが、checkout API→startCheckoutは確認しない。利用資格のあるログイン済み利用者の直接呼出しで、承認文書なしでもセッションができる。匿名で購入できるとの意味ではない。

受入条件：APIでも承認/停止/価格を同じサーバー判定で強制

対象：`api/camellia/checkout.ts`, `lib/billing/stripe.ts`

### BIL-02 — Stripe test/liveの顧客・権利・台帳が共通

旧監査の原因記録（現在も存在すると断定しない）：テスト顧客がlive側セッションに再利用される。Webhookにもlivemodeによる保存先分離がなく、テストで通常のPlus権利・売上台帳が作られ得る。画面にmodeも返さない。実事故を確認したわけではない。

受入条件：test専用rootと権利を分離。本番はtest権利を読まない。既存台帳を推測で移行しない

対象：`lib/billing/stripe.ts`, `lib/billing/webhook.ts`, `lib/membership/server.ts`

### BIL-03 — 個人記録削除後にPortalへ進めない

旧監査の原因記録（現在も存在すると断定しない）：PortalもrequireEligibleUserを通るため、正しい本人tokenでもrootプロフィール削除後はPROFILE_REQUIRED/403。個人記録削除はStripe解約ではない。

受入条件：契約管理はプロフィールなしの本人確認・Auth世代照合で到達可能にする

対象：`api/camellia/checkout.ts`, `lib/server/eligibility.ts`

### BIL-04 — 新規受付停止が既存契約処理まで止める

旧監査の原因記録（現在も存在すると断定しない）：CAMELLIA_BILLING_ENABLED=falseでWebhook/Portalも停止。config/billing.enabled=falseでも更新/解約/返金処理を拒否し、UIはcheckoutReady=falseで管理ボタンを隠す。

受入条件：新規Checkout停止と既存のWebhook/解約/返金/履歴照会を分離

対象：`api/camellia/billing-webhook.ts`, `api/camellia/checkout.ts`, `lib/billing/webhook.ts`, `components/PlusOffer.tsx`

### BIL-05 — 購入前に実Stripe Priceの金額・通貨・周期を照合しない

旧監査の原因記録（現在も存在すると断定しない）：環境のprice IDをそのままCheckoutへ渡す。運営configに500円/月と書いても、Stripe側に別料金/年額等を選べば先に支払い画面が開き、後のWebhookで拒否または契約期間のズレとなり得る。実Priceの誤設定を確認したという意味ではない。

受入条件：承認時と申込時に正規Priceのactive/500JPY/month等を検証

対象：`lib/billing/stripe.ts`, `scripts/billing-config.mjs`

### BIL-06 — 既存Plusにも別の購入セッションが作れる

旧監査の原因記録（現在も存在すると断定しない）：有効なbilling_subscriptionがあってもstartCheckoutが読み取らず、別セッションを作成。二重契約/請求につながり得る。実請求はしていない。

受入条件：有効契約/進行中申込をサーバー側で確認し、再利用か管理画面へ誘導

対象：`lib/billing/stripe.ts`

### BIL-07 — Checkoutセッション作成に冪等キーがない

旧監査の原因記録（現在も存在すると断定しない）：顧客作成だけにはキーがあるが、session作成は連続3回で3件。リトライ/二重タブも保護がない。3回課金されたとの意味ではない。

受入条件：本人に結び付く申込intentとセッション作成の冪等性を検証

対象：`lib/billing/stripe.ts`

### BIL-08 — 新Stripe形式の返金を無視する

旧監査の原因記録（現在も存在すると断定しない）：charge.refundedでcharge.invoiceがなくpayment_intentだけあるとignored/200。返金後もアプリ権利が残り得る。

受入条件：正規PaymentIntent/Invoiceとの照合、全額/部分/順序逆転の反映

対象：`lib/billing/stripe.ts`

### BIL-09 — 他商品のUSD請求を200で無視できない

旧監査の原因記録（現在も存在すると断定しない）：署名確認後、対象価格を除外する前にJPY限定検証が走りINVALID_STRIPE_EVENT→400。共有Stripeアカウントの他商品を無視するという説明と不一致。

受入条件：署名確認を維持して対象を識別し、対象外の商品/通貨は200 ignored

対象：`lib/billing/stripe.ts`, `lib/billing/webhook.ts`

### BIL-10 — 解約予約済みでも自動更新と表示する

旧監査の原因記録（現在も存在すると断定しない）：memberStatusはcancelAtPeriodEndを返さず、PlanCardはpaidなら常に「自動で更新されます」。解約予約後も期間内権利は維持しつつ、更新予定の表示を変える必要がある。

受入条件：契約状態をAPI→型→UIへ通し、解約予定日と非更新を表示

対象：`lib/membership/server.ts`, `components/PlanCard.tsx`

### BIL-11 — 解約予約の取消イベントを無視する

旧監査の原因記録（現在も存在すると断定しない）：cancel_at_period_endがtrue→falseに戻るsubscription.updatedはignored。内部に古い解約予定が残る。

受入条件：両方向の更新とイベント再送/逆順を検証

対象：`lib/billing/stripe.ts`

### BIL-12 — 支払い完了の戻り先に反映待ち・再照会がない

旧監査の原因記録（現在も存在すると断定しない）：success_urlは?plus=successだが、この値を処理する画面がない。Myのプランはマウント時に1回だけ照会するため、Webhookが遅れた場合はFree表示が残り得る。成功URLだけでPlusにしてはいけない。

受入条件：サーバー確認中の表示と上限付き再照会。実Webhook遅延/失敗時を受入

対象：`lib/billing/stripe.ts`, `components/PlanCard.tsx`, `app/page.tsx`

### BIL-13 — プラン確認失敗時にFreeバッジを出す

旧監査の原因記録（現在も存在すると断定しない）：plan未取得＋errorありではloading=false/plus=falseとなるため、確認不能でも「いまのプラン：Free」。エラー文は併記されるが断定が矛盾する。

受入条件：確認不能はunknownのまま表示し再確認を用意

対象：`components/PlanCard.tsx`

### BIL-14 — 購入前確認の版・同意をサーバーに保存しない

旧監査の原因記録（現在も存在すると断定しない）：PR117の確認画面は追加済み。ただしPOSTはoperationだけで、確認した料金/規約版や申込intentを照合・保存しない。法的適否の断定ではなく、契約の監査証跡の不足。

受入条件：提示条件のversion/同意時刻を本人に結び付け、再送と設定変更も保護

対象：`components/PlusOffer.tsx`, `lib/billing/client.ts`, `api/camellia/checkout.ts`

### NOT-01 — 停止・認証失敗・通信失敗がすべて準備中になる

旧監査の原因記録（現在も存在すると断定しない）：deliveryReady:falseへ統合し、UIが初回マウント時に1回しか確認しない。理由・再確認・認証復元後の再取得がない。今回ユーザーの症状を生む経路は確定したが、本番の失敗条件は実ログ待ち。

受入条件：確認中/停止/ログイン必要/エラー/利用可能を分ける

対象：`lib/notifications/push-client.ts`, `components/NotificationPreferences.tsx`

### NOT-02 — token取得失敗が例外捕捉の外

旧監査の原因記録（現在も存在すると断定しない）：authHeaders/getIdTokenがtry外、effect側にもcatchなし。初期の準備中表示のままになり得る。

受入条件：token取得も捕捉し、Auth復元と失敗後の再確認を検証

対象：`lib/notifications/push-client.ts`

### NOT-03 — 不一致のVAPID鍵ペアでも準備確認を通る

旧監査の原因記録（現在も存在すると断定しない）：鍵は長さ/先頭だけを確認。別ペアの公開鍵と秘密鍵を渡しても設定確認に成功し、署名は検証失敗。今回の本番設定が不一致だと確認したわけではない。

受入条件：鍵値を出さず公開鍵の曲線/秘密鍵との対応を検証

対象：`lib/notifications/webpush.ts`

### NOT-04 — 鍵更新後も古いPush購読を再利用する

旧監査の原因記録（現在も存在すると断定しない）：getSubscriptionがあればapplicationServerKeyを比較せず使う。登録成功の表示でも新しい鍵で送れない可能性がある。

受入条件：鍵の不一致・期限切れ・再登録・ユーザーの許可を検証

対象：`lib/notifications/push-client.ts`

### NOT-05 — 通知登録がアカウントにつき1端末だけ

旧監査の原因記録（現在も存在すると断定しない）：notification_registrationを上書きするためPC/スマホを両方登録すると後の端末だけになる。別アカウントで同じ端末endpointを登録した場合の所有整理もない。

受入条件：1端末仕様を明示するか、端末別登録と解除を実装

対象：`lib/notifications/delivery.ts`

### NOT-06 — 頻度変更と配信再実行で日1回上限を超える

旧監査の原因記録（現在も存在すると断定しない）：重複キーがuid:frequency:periodなので同じ日にdaily→weeklyで再送可能。通常Cronは日1回なので、設定変更だけで必ず2通届くとは言わない。

受入条件：頻度とは独立したJST日次counterと週次上限を検証

対象：`lib/notifications/delivery.ts`

### NOT-07 — Pushの401/403等の理由を失う

旧監査の原因記録（現在も存在すると断定しない）：404/410以外はunknownにまとめ、HTTP理由や原因分類が保存されない。鍵設定不良と一時障害を切り分けられない。

受入条件：endpointや鍵をログに出さず、固定理由コードと復旧手順を追加

対象：`lib/notifications/webpush.ts`, `api/camellia/notification-cron.ts`

### NOT-08 — 登録済み/OS許可/端末状態がUIで確認できない

旧監査の原因記録（現在も存在すると断定しない）：APIはrevisionと配信可否のみ。再読込後はsaved/serverSavedが初期値となり再保存が必要で、登録済みかどうかも示さない。

受入条件：本人の端末登録・OS許可・配信希望・サービス状態を区別

対象：`api/camellia/notification-settings.ts`, `components/NotificationPreferences.tsx`

### SHR-01 — 既存Plusの共有が新規決済受付と連動する

旧監査の原因記録（現在も存在すると断定しない）：sharingReady=checkoutReady&&plusNow。新規購入を止めると支払済み/紹介体験の新しい共有まで止まる。過去リンクのreadもStripe鍵設定に依存する。

受入条件：有効権利・共有運用停止・新規課金受付を分離

対象：`lib/membership/server.ts`, `api/camellia/share.ts`

### SHR-02 — Place停止後も共有リンクから古い説明を読める

旧監査の原因記録（現在も存在すると断定しない）：共有内容がスナップショットで、readは元Placeの公開状態を確認しない。元データは公開情報であり、私的会話の漏洩ではない。

受入条件：停止/訂正/削除時に共有内容をどう扱うか決めて反映

対象：`lib/partner/service.ts`

### SHR-03 — 共有履歴が最新30件で止まる

旧監査の原因記録（現在も存在すると断定しない）：listはlimit(30)で続きを取得できない。1日10件・7日期限なら、古い有効リンクが履歴に出ず個別取消へ進めない場合がある。

受入条件：有効な古いリンクを含むページングと取消を検証

対象：`lib/partner/service.ts`, `components/PartnerShareDialog.tsx`

### SHR-04 — 取消・期限切れは開いた画面から自動消去しない

旧監査の原因記録（現在も存在すると断定しない）：公開画面は初回readだけ。新しいreadは拒否できるが、開きっぱなしの表示・コピー・スクリーンショットを回収する機能ではない。リンクを持つ人が閲覧する方式。

受入条件：提供範囲を明示し、必要なら画面の再確認を追加。転送/コピーの回収を保証しない

対象：`screens/PartnerShareScreen.tsx`

### REF-01 — 入場招待とPlus紹介が同名で別経路

旧監査の原因記録（現在も存在すると断定しない）：旧MemberInviteは8文字コード/3人まで、追加ReferralPreparationは43文字リンク/月3件は装飾。Myに両方の入口があり、旧コードはPlus特典へ接続しない。

受入条件：入口/名称/説明を統一し、既存招待の互換を保護

対象：`components/MemberInvite.tsx`, `components/ReferralPreparation.tsx`, `lib/auth/access.ts`, `lib/referral/client.ts`

### REF-02 — 確認済みメールIDだけでは紹介できない

旧監査の原因記録（現在も存在すると断定しない）：verifiedReferralIdentityはGoogle/LINEのidentity keyを要求し、メール認証済みでもIDENTITY_REVIEW_REQUIRED。無料メールIDとの利用体系が不整合。

受入条件：確認済みメールIDに合う安全な本人識別/重複防止を設計し実登録で確認

対象：`lib/referral/identity.ts`

### REF-03 — 紹介リンクの履歴・取消・期限管理が未接続

旧監査の原因記録（現在も存在すると断定しない）：新UIは発行・コピー・共有だけで履歴/取消がない。APIもissue/capture/completeのみ。referral_codesに期限も保存していない。campaign停止とは別に本人が撤回する導線が必要。

受入条件：受付停止後も本人が既存リンクを確認・取消できる

対象：`components/ReferralPreparation.tsx`, `api/camellia/referral.ts`, `lib/referral/service.ts`

### REF-04 — 有料契約との重複確認が抜ける

旧監査の原因記録（現在も存在すると断定しない）：overlapPolicy=reject_any_priorでもlegacy subscriptionだけを見てStripe billing_subscriptionを見ないため、既に有料の新規IDにも紹介grantを作れる。

受入条件：有料/運営体験/紹介体験の重複方針を統一して照合

対象：`lib/referral/service.ts`

### REF-05 — 月3件超の新規側特典がdeclineに固定されている

旧監査の原因記録（現在も存在すると断定しない）：スクリプトはnewcomerAfterCap=decline。UIは装飾だけ月3件と説明するが、4人目の新規側も特典を拒否する。紹介回数無制限/超過時特典の未決定事項と照合が必要。勝手に値を変えていない。

受入条件：運営が超過時方針を承認し、境界3/4人目を受入

対象：`scripts/referral-config.mjs`, `lib/referral/service.ts`, `components/ReferralPreparation.tsx`

### REF-06 — 登録に10分超かかると特典取得が失敗し説明がない

旧監査の原因記録（現在も存在すると断定しない）：capture intentは10分。期限切れ/403/409等でpendingを消し、完了失敗をUIへ示さない。メール到着待ち/別端末で新規登録した場合も失敗し得る。

受入条件：期限と適用結果を案内し、本人確認を弱めない復旧経路を用意

対象：`lib/referral/registration.ts`, `lib/referral/client.ts`

### REF-07 — 両方Plus7日という資料と実付与が異なる

旧監査の原因記録（現在も存在すると断定しない）：release-setup/referral-configの説明は両方Plus7日だが、grantは新規側trialと紹介者の装飾だけ。今回の会話の既決定は新規側7日/紹介者装飾であり、どの最新版を採るか運営照合が必要。

受入条件：確定仕様に合わせてコード/画面/案内を揃える

対象：`docs/release-setup-ja.md`, `scripts/referral-config.mjs`, `lib/referral/service.ts`

### REF-08 — 永久装飾が100件より先へ進めない

旧監査の原因記録（現在も存在すると断定しない）：creditsは101件取得→100件表示、moreCreditsを返すがページングがない。権利が消えるわけではないが、長期利用の取得/装着が制限される。

受入条件：100件超、別ページの装着、受付停止後の永久権利を検証

対象：`lib/referral/decorations.ts`, `components/TreeDecorations.tsx`

### REF-09 — 月予算は実費ではなく固定予約で消費される

旧監査の原因記録（現在も存在すると断定しない）：現在の設定では1人50円予約・月1万円。AI未利用でも200件相当で新規受付が止まり得る。未使用予約を返す運用がなく、実請求と同じ意味ではない。値の承認自体は今回未照合。

受入条件：予約/推定実費/実請求を分け、承認済み条件で未使用分の返却を検証

対象：`scripts/referral-config.mjs`, `lib/referral/service.ts`

### REF-10 — 新紹介UI/成立/装飾の計測が未接続

旧監査の原因記録（現在も存在すると断定しない）：発行UIにonTrackがなく、complete成功でも紹介成立イベントを送っていない。旧member_inviteの計測とは別物。旧候補の追加計測は現mainにない。

受入条件：本文/メール/tokenを含めず、成立・装飾を成功後だけ冪等に計測

対象：`components/ReferralPreparation.tsx`, `lib/referral/client.ts`, `lib/analytics/posthog.ts`

### AI-01 — ログイン済みFreeは日30回が適用されない

旧監査の原因記録（現在も存在すると断定しない）：未登録free-chatはdevice/networkの日次台帳を通るが、通常chatは20回/5分の共有limiterのみ。6分間隔の31送信が同一JST日に全生成された。文書は未登録のみと記すが、既決定のFree日30との仕様照合が必要。

受入条件：Free/Plus/紹介枠をサーバー判定し、1日境界・昇格/降格・両話し方で上限を検証

対象：`lib/conversation/gemini-runtime.ts`, `lib/server/shared-limit.ts`, `lib/free/chat-runtime.ts`

### AI-02 — 紹介専用AI枠が通常UIから使われず原価制御も分かれる

旧監査の原因記録（現在も存在すると断定しない）：runtimeはusageLane=referral_extensionだけ専用予約するが、requestGeminiはusageLaneを送らない。紹介利用者の通常送信は日次Free枠の適用漏れとも組み合わさり、紹介月予算で全会話原価を制御する実装ではない。

受入条件：基本枠を保護し、本人の明示した専用枠だけ予約/確定/返却/unknown保留へ接続

対象：`lib/conversation/client.ts`, `lib/conversation/gemini-runtime.ts`, `lib/referral/ai-runtime.ts`

### AI-03 — 承認済み単価の古さを検出しない

旧監査の原因記録（現在も存在すると断定しない）：checkedAtが構文的に日付なら2000年の設定でもestimateとなる。有効期限や最新価格との照合がない。現在の実単価や実請求を検証したわけではない。

受入条件：運営が単価の有効性を確認でき、失効時は追加枠だけ安全停止。既存基本利用を保護

対象：`lib/server/ai-observation.ts`

### PLC-01 — 未登録でも保存ボタンが出てログインエラーになる

旧監査の原因記録（現在も存在すると断定しない）：公開Place詳細の「この場所を保存する」を押すとログインしてくださいと出るだけ。現在の画面にCamellia ID引継ぎの導線がない。「ここへ行ってみたい」の端末内選択は機能する。

受入条件：端末内保存か、保存が必要な理由付きID案内へ接続

対象：`screens/PlaceScreen.tsx`, `lib/place/client.ts`

### PLC-02 — 公開14件の構造化条件が全件未登録

旧監査の原因記録（現在も存在すると断定しない）：budget/durationMinutes/weeklyHours/reservationが全件なし。エリア/希望の選択は可能だが、価格/所要時間/営業時間/予約なしを指定すると全件一致しなくなる。未知を勝手に条件一致させないエンジンの動作自体は正しい。

受入条件：実情報を運営確認して入力、または未対応条件を明示

対象：`lib/place/conditions.ts`, `screens/PlaceScreen.tsx`, `data/place-introductions-fukuoka.ts`

### PLC-03 — 公開14件に地図リンクが1件もない

旧監査の原因記録（現在も存在すると断定しない）：住所と公式URLはあるがmapUrlは全件空。現実の場所へ移動する中心導線の一部が未接続。予約リンクなしは文化施設等では必ずしも不具合ではない。

受入条件：各場所の正しい地図リンクを確認して導線を受入

対象：`screens/PlaceScreen.tsx`, `data/place-introductions-fukuoka.ts`

### PLC-04 — Plusの個別化とFreeとの差が限定的

旧監査の原因記録（現在も存在すると断定しない）：希望によるrankPlacesはFreeにも同じローカル並べ替えを提供。Plus比較の主な追加は同じ希望の一致理由/タグ。より深い個別提案や条件比較を有料価値として案内する範囲を実提供に合わせる必要がある。

受入条件：差分を確定し、無料価値を保ちながら案内を実態と一致

対象：`screens/PlaceScreen.tsx`, `components/PlaceComparison.tsx`, `lib/place/recommendation.ts`

### PLC-05 — 絞り込みは読込済みカタログだけ

旧監査の原因記録（現在も存在すると断定しない）：一覧20件ごとのローカルfilter。20件以降に合う場所があっても読込前は候補に出ない。現在の14件では未発現。

受入条件：部分検索と明示するか、全対象検索/条件付きページングへ

対象：`lib/place/service.ts`, `screens/PlaceScreen.tsx`

### PLC-06 — 一覧から詳細を開いても最新公開状態を取り直さない

旧監査の原因記録（現在も存在すると断定しない）：open(place)は一覧のオブジェクトを表示する。読み込み後に掲載停止/訂正されても、保存等のAPI操作まで古い説明や外部リンクが残る。

受入条件：詳細を開く際に再取得し、停止/通信失敗を区別

対象：`screens/PlaceScreen.tsx`

### DAT-01 — 保持期間の起算点が説明と違う

旧監査の原因記録（現在も存在すると断定しない）：スクリプトは期限後90日/30日と説明するが、コードはcreatedAt＋期間とexpiresAt<=nowで削除。作成91日前・期限1秒前のfixtureが削除対象になった。

受入条件：起算点を明示して承認し、境界前後/dry-run/変更中断を検証

対象：`lib/server/retention.ts`, `scripts/retention-policy.mjs`

### DAT-02 — 未照合のAI使用量を削除できる

旧監査の原因記録（現在も存在すると断定しない）：usage=null、estimate=usage_incompleteでも期限と作成時刻だけで削除。原価確認前の証拠を失い得る。ローカル運用台帳fixtureだけで再現し、実データは消していない。

受入条件：進行中/unknown/法的保全をholdし、明示終了レビューなしでは削除しない

対象：`lib/server/retention.ts`

### DAT-03 — 長い1会話で個人記録全体の同期が止まる

旧監査の原因記録（現在も存在すると断定しない）：会話を1つのimports文書に保存し、700,000bytes超でmapCamelliaState全体がARCHIVE_RECORD_TOO_LARGE。1000メッセージ×300字の合法的な蓄積で再現。原本保護はあるが同期できなくなる。

受入条件：会話を安全に分割保存/復元し、互換/途中失敗/削除/複数端末を検証

対象：`lib/schoolpark/map.ts`, `lib/schoolpark/sync.ts`

### DAT-04 — 保持削除の対象が一部コレクションだけ

旧監査の原因記録（現在も存在すると断定しない）：現expiry allowlistは主に利用制限/usage/共有。通知購読/配信履歴、紹介台帳/identity/装飾、店舗操作、Circle等の全ライフサイクル保持はこのCLIでは完結しない。保持未決定を理由に削除を勝手に開始していない点は維持。

受入条件：種類別期間/保全/所有権/削除方式/運用者を一覧にし、安全な対象確認を用意

対象：`lib/server/retention.ts`, `scripts/retention.mjs`

### DAT-05 — 個人記録の削除はAuth閉鎖や契約解約ではない

旧監査の原因記録（現在も存在すると断定しない）：Circle文章、運営台帳、Stripe契約、Auth自体は残る。現規約は別途問い合わせ等を示すが、アプリの削除だけで全てがなくなる体験ではない。

受入条件：各残存データの本人向け案内と運営受付/実行手順を受入

対象：`lib/schoolpark/delete.ts`, `lib/schoolpark/sync.ts`, `public/terms.html`

### DAT-06 — exportは端末の個人記録が中心

旧監査の原因記録（現在も存在すると断定しない）：state JSONにCircleの投稿/通報、サーバーPlace bookmark、共有/紹介台帳、支払い履歴等は含まれない。完全な全サービスexportではない。

受入条件：export対象外を案内し、必要なサーバー記録の取得手順を用意

対象：`screens/MyScreen.tsx`, `lib/storage/backup.ts`

### FOR-01 — 保存済みcardIdを表示に使っていない

旧監査の原因記録（現在も存在すると断定しない）：FortuneScreenもfortuneMessageも現在のprofile.idと日付から再抽選する。ID引継ぎ等でprofile.idが変わると、保存データは旧カードなのに画面は別カード。保存したorientationとの表示不一致も起こり得る。

受入条件：保存済みcardId/orientationを優先し、引継ぎ/復元/再ログインで変わらないことを確認

対象：`screens/FortuneScreen.tsx`, `lib/fortune/engine.ts`, `lib/free/handover.ts`

### CIR-01 — 個人記録削除後の残存投稿を操作する導線が弱い

旧監査の原因記録（現在も存在すると断定しない）：文章は残る一方、circle APIは削除操作もrequireEligibleUserを通すためプロフィール再作成前は拒否される。運営依頼は可能だが、そのまま本人が一覧/削除へ進む経路ではない。

受入条件：本人の残存文章管理と新規参加資格を分離するか、分かる運営窓口を用意

対象：`api/camellia/circle.ts`, `lib/server/eligibility.ts`, `lib/schoolpark/delete.ts`

### CIR-02 — Foreground pollingのFirestore read負担

旧監査の原因記録（現在も存在すると断定しない）：3秒ごとにmember/activityの2文書をtransaction read。新着がなくても開いている利用者1人につき概算2400read/時＋他の読込。実請求を測った値ではない。

受入条件：利用規模に応じて計測し、即時性を保つ監視/通知方式を検討

対象：`lib/circle/updates.ts`, `lib/circle/service.ts`

### ANA-01 — 初回購入と継続更新が同じ転換イベントになる

旧監査の原因記録（現在も存在すると断定しない）：初回と次月invoiceの両方でplus_complete Outboxが作られる。初回転換と継続売上を分ける属性もない。実PostHog二重計上を確認したわけではない。

受入条件：新規転換/更新/返金を区別し、再送を冪等化

対象：`lib/billing/webhook.ts`

### ANA-02 — 課金Outboxの実配送・同意連携がない

旧監査の原因記録（現在も存在すると断定しない）：現mainではbilling_analytics_outboxを作るだけで消費する処理が見当たらない。本人同意/停止/再送/受信先の実着信を含む決済計測が完了していない。

受入条件：同意と帰属を確認したサーバー配送を接続し、実着信を照合

対象：`lib/billing/webhook.ts`, `lib/analytics/posthog.ts`

### ANA-03 — 課金側と画面側で利用者の識別子が違う

旧監査の原因記録（現在も存在すると断定しない）：課金Outboxはcamellia_+Firebase UID、画面はcamellia_+profile.id。通常は別値で、そのまま送ると同じ人のPlusファネルにつながらない。現在はサーバー配送未接続なので実着信の不一致は未確認。

受入条件：UIDを外へ露出せず、承認済みの帰属IDで照合。異なるアカウントの誤統合を禁止

対象：`lib/billing/webhook.ts`, `lib/analytics/posthog.ts`, `hooks/useCamelliaStore.ts`

### UX-01 — 画像失敗時の非表示をPR118で追加

旧監査の原因記録（現在も存在すると断定しない）：監査中にPR118がmainへマージされた。ActionCard/ActionSheet/TodayのonErrorで画像を非表示にし、壊れた画像の露出を軽減。現在SHAで5幅の基本導線はPASS。実CDN全件配信・画像失敗時の全画面受入は別確認。

受入条件：壊れた画像の非表示後にも説明/選択導線が使え、写真実配信を確認

対象：`components/ActionCard.tsx`, `components/ActionSheet.tsx`, `screens/TodayScreen.tsx`

### UX-02 — 気分ラベル・Google案内・Discover分割を改善

旧監査の原因記録（現在も存在すると断定しない）：PR118で気分ボタンの改行抑制、Googleのアプリ内ブラウザ案内/エラー、Discover件数分割を追加。取り込み後の同SHAでlint/typecheck/70 unit/buildと5幅の一部導線を再実行した。Google実ログインや全24件境界の操作までは受入していない。

受入条件：実Google/LINE内ブラウザとページ境界を確認。未知エラーコードの一般画面表示も点検

対象：`screens/AccountScreen.tsx`, `components/AccountSettings.tsx`, `app/globals.css`, `screens/DiscoverScreen.tsx`

### AUTH-01 — メールID・Google単独IDからの追加連携が制限される

旧監査の原因記録（現在も存在すると断定しない）：directIdではLINE/PassportだけでなくGoogle追加ボタンもdisabled。メールIDを作った後にGoogleを同じ記録へ追加する操作も現在使えない。既存LINEからGoogleをつなぐ経路とは非対称。自動統合しない保護は維持すべきだが、案内文はGoogle単独IDだけを説明する。

受入条件：対応する連携方向を明示し、追加実装時は重複/別ユーザー誤統合を防ぐ実認証テスト

対象：`components/AccountSettings.tsx`

### GATE-01 — 今回UIが止まった本番reasonは未確定

旧監査の原因記録（現在も存在すると断定しない）：最新ログまたは認証付きnotification-settingsのStatus/Responseが必要。publicの401は想定応答。鍵値・tokenは不要。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`api/camellia/notification-settings.ts`

### GATE-02 — 実Stripeの購入から返金まで未受入

旧監査の原因記録（現在も存在すると断定しない）：テストモードの実Checkout/Webhook/更新/失敗/解約/再開/返金/削除後管理、Price実値、現在test/live modeを照合できていない。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`docs/stripe-setup-ja.md`

### GATE-03 — 実端末のPush許可・配送・停止が未受入

旧監査の原因記録（現在も存在すると断定しない）：Android/iOS/ホーム画面/複数端末、VAPID/Cron/無効購読/停止後の実配送を確認できていない。日12時の設定はコード確認のみ。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/notifications/delivery.ts`, `public/sw.js`

### GATE-04 — 最新SHAの実認証・複数端末同期・削除が未受入

旧監査の原因記録（現在も存在すると断定しない）：メール/LINE/Google、ID移行、復元、通信失敗と競合、削除後の非復活を専用アカウントで確認。過去の本人PASSを流用しない。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/auth/email-id.ts`, `lib/schoolpark/sync.ts`

### GATE-05 — 最新SHAの2アカウント/Moderator/店舗連携は未受入

旧監査の原因記録（現在も存在すると断定しない）：公開status/Feed Queryはready。投稿/通報/ブロック/モデレーター操作/Place連携の本番相当受入とは別。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/circle/service.ts`

### GATE-06 — 本番Firestore Rules/IAM/claimsの実配置未照合

旧監査の原因記録（現在も存在すると断定しない）：tests/fixturesはsnapshotで本番Rulesではない。デプロイせず、現実の権限境界と秘密管理を別途確認する。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`security/README.md`, `tests/fixtures/schoolpark.firestore.rules`

### GATE-07 — 実Geminiの品質・token・実請求が未照合

旧監査の原因記録（現在も存在すると断定しない）：両話し方の20ペア品質、安全性、初回速度、失敗/中断時原価、見積と請求を確認。GET enabledやfixture応答は代用しない。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/conversation/gemini-runtime.ts`

### GATE-08 — PostHog実着信とファネルが未照合

旧監査の原因記録（現在も存在すると断定しない）：Project594848のlearnが12秒応答なし。データ照会やInsights変更はしていない。HTTP受付やOutbox作成を実着信と呼ばない。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/analytics/posthog.ts`

### GATE-09 — 紹介掲載と実店舗提携の受入を分ける

旧監査の原因記録（現在も存在すると断定しない）：14件は公開情報によるintroduction、partner/sponsored/写真は0。提携・写真許諾・店舗特典の実運用や実予約/来店成功ではない。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`lib/place/service.ts`

### GATE-10 — 実OS/読み上げ/低速本番の受入不足

旧監査の原因記録（現在も存在すると断定しない）：375/390/412/768/1280のChromiumは一部導線PASS。iPhone Safari/Samsung/VoiceOver/TalkBack/実OS keyboard/LCPやCDNは未測定。大きい初期JSチャンク警告も残る。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`vite.config.ts`, `app/globals.css`

### GATE-11 — 未決定値/販売案内の運営確認

旧監査の原因記録（現在も存在すると断定しない）：Plusの回数/文脈、紹介期間/予算/超過/重複、保持期間等の承認実体を照合。資料に11/25決定として値があっても今回勝手に決定・適用しない。特商法の事業情報/解約表示も運営確認。

受入条件：必要な実接続/実操作/運営決定の証拠を同じ候補へ記録

対象：`scripts/referral-config.mjs`, `scripts/retention-policy.mjs`, `public/tokushoho.html`

元の75件のIDは全件保持。追加の通知問題は[new-findings-20261130.md](new-findings-20261130.md)に別記し、過去の件数へ混ぜない。


## 2026-12-01追加修正（75件のIDは維持）

PLC-05は上限付き全公開候補scanへ修正しローカル検証。BIL-14は確認quoteと不変契約のStripe結合を追加しPR137 CI/Vercel SUCCESS。初回の原因/評価はfindings-75.jsonのpriorEvaluationsへ保存。最新差分はplace-catalog-filter.md / plus-contract-binding.md、実Production/実Stripe受入は未合格。
