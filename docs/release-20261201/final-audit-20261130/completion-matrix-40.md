> **後続の12月1日更新**：[残存障害の対応表](../closeout/release-completion-report.md)。通知受信・Stripe test4操作は本人確認済み、提示済み数値も承認済み。以下は過去時点の記録で、未確認の欄を現在の判定へ流用しない。

> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# D. 既存40項目を省略しない対応表

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。

元表は docs/release-completion-20261110/release-completion-report.md。①〜⑫・⑭〜⑯に加え、運営判断と保護項目も引継ぐ。過去の本人受入は今回の新SHAの合格に転用しない。

|採用事項|改修前の扱い|今回の候補/現本番|自動検証|根拠|残課題|
|---|---|---|---|---|---|
|① Today中心1件＋別候補|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|② 自動提案＋本人調整|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|③ Plusの個別化・比較・Place|旧表の段階は過去結果のみ。最新mainの実コードと照合|500円/月のPrice照合・mode分離・Portal/既存Webhook・任意課金計測を修正。|PASS（記載したローカル範囲）|Stripe / billing / member-free-limit / final-release|Stripe実接続/Plus価値/単価・利用枠・実請求|
|④ 提案＋任意の店舗特典|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑤ 初期無料実証|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑥ 基本掲載無料・有料任意|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑦ 女性の希望に合う場所・体験|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑧ 4分野を同等に展開|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑨ 登録前の価値体験|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑩ Check→提案→Place/Discover→Action→Reflection|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑪ 店舗実在・許可・情報・履歴・停止|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑫ Plus500円・店舗基本無料・原価と転換計測|旧表の段階は過去結果のみ。最新mainの実コードと照合|500円/月のPrice照合・mode分離・Portal/既存Webhook・任意課金計測を修正。|PASS（記載したローカル範囲）|Stripe / billing / member-free-limit / final-release|Stripe実接続/Plus価値/単価・利用枠・実請求|
|⑬ 正式リリース可否は運営判断|旧表の段階は過去結果のみ。最新mainの実コードと照合|今回も正式リリース判断を運営に分離。|PASS（記載したローカル範囲）|final-go-no-go|NO-GO条件の解消後に運営判断|
|⑭-1 発見目的のToday・Check非強制|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑭-2 CircleのPlaceを手動選択|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑭-3 店舗投稿はPlaceのイベント・体験のみ|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑭-4 Circle新着＋本人が選んだToday希望|旧表の段階は過去結果のみ。最新mainの実コードと照合|既存の選択→行動→任意Reflectionを維持し、Freeの6幅で再検証。|PASS（記載したローカル範囲）|unit / browser-free / production-relay|現実の体験価値と新SHAでの実認証受入|
|⑭-5 本人が選ぶ通知種別・頻度・停止|旧表の段階は過去結果のみ。最新mainの実コードと照合|原因別UI・VAPIDペア・多端末・日次重複を修正。|PASS（記載したローカル範囲）|webpush / activation / final-release|本番reason・実端末Pushの受入|
|⑭-6 体験価値・D7/D30・Circle→Place・感想|旧表の段階は過去結果のみ。最新mainの実コードと照合|PostHog594848実着信を読み取り確認し、新規イベントに環境/版タグを追加。|PASS（記載したローカル範囲）|posthog-ingestion / analytics tests|新SHA着信/JST定義・紹介イベント・D7/D30実測|
|⑮-1 明示共有・非公開原本保護・匿名の閲覧ページ|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-2 新規登録完了で7日体験／紹介者月3件|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-3 任意装飾・永久保有・競争なし|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-4 7日終了・自動課金なし・1人1回・AI上限|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-5 自己紹介・重複・大量登録の抑止|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-6 月予算・AI枠・異常増加・緊急停止|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-7 正式リリース後のみ紹介開始|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑮-8 数値基準・超過時・重複規則・期間は保留|旧表の段階は過去結果のみ。最新mainの実コードと照合|メールID/匿名proof・履歴/取消・追加AI・永久装飾ページングを接続。既存Plus原価/未使用予算/紹介計測は残存。|PASS（記載したローカル範囲）|referral / trial-ai / activation / final-release emulator|実登録・事業条件・運営設定・新イベント受入|
|⑯-1 希望に合う場所・体験を伝える|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-2 異なるジャンルを少数ずつ|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-3 認知・予約・再発見、成果保証しない|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-4 基本情報＋体験必須・限定企画任意|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-5 既存地図・予約・問合せが基本|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-6 オンライン集計＋希望店舗の来店確認|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-7 基本無料、任意有料を段階導入|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-8 条件を厳密に絞り希望で推薦・理由|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-9 任意のMemory・Reflection・Circle連携|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|⑯-10 完成目標・営業方法・件数・有料額・来店方式|旧表の段階は過去結果のみ。最新mainの実コードと照合|独立紹介掲載は現在21件。店舗担当のscope・審査・監査は維持。最新詳細・地図・端末保存を改善。|PASS（記載したローカル範囲）|production-public / Place emulator|構造化条件補完・店舗担当の実受入。提携0を紹介公開の阻害としない|
|保護 既存データ／Auth／Fortune／Tree／会話／Circle|旧表の段階は過去結果のみ。最新mainの実コードと照合|保存済Fortune・長会話分割・未照合AI保持を修正。v3/v4と削除tombstoneを維持。|PASS（記載したローカル範囲）|profile-restore / completion-sync / final-release|新SHAで実アカウント同期・削除・ロールバック受入|
|安全 認証と認可、他人のデータ、店舗境界、共有|旧表の段階は過去結果のみ。最新mainの実コードと照合|依存Critical/High0、test/live・所有者・scopeを保護。|PASS（記載したローカル範囲）|audit-production-fixed / emulator|実IAM/Rules/claimsと中低リスク判断|
|UX スマホ・読込・空状態・アクセシビリティ・低速|旧表の段階は過去結果のみ。最新mainの実コードと照合|6幅のFree基本機能と会話切替を再実行。|PASS（記載したローカル範囲）|browser-free / browser-conversation|実OSキーボード/読み上げ/本番低速|

## 追加差分の追跡

元の全項目は上記に保持。通知入口はPR132で修正し6幅12ケースを追加確認。紹介の成立/装飾計測はPR131、未使用予約枠の承認付き返却は後続で追加実装した。新しいローカル再実行は73 unit/21 emulator suites/build PASS。実配信・新イベント着信・Plus契約policy等の残課題はPASSへ変更していない。sourceと証拠は[通知入口](notification-entry-acceptance.md)・[紹介予約枠](referral-reservation-acceptance.md)を参照。

最新の通知保護PR134の追加検証は74 unit/21 emulator suites/build/12 browserケースPASS。元の40項目と37機能の実環境未受入は変更しない。[追加通知](notification-controls-acceptance.md)と[追加指摘](new-findings-20261130.md)を参照。

PR135の依存修正は[dev-dependency-security.md](dev-dependency-security.md)。新依存でfresh npm ci/74 unit/21 emulator/build/30 browserケースを再実行。元の40項目・37機能の実受入不足をこの合格で埋めない。

Plus条件readerの追加差分は[plus-runtime-policy.md](plus-runtime-policy.md)。source249da0cで75 unit/22 emulator suites/8 browserケース/build PASS。業務条件やStripeへの接続を完了したことにはしない。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Place公開候補の条件検索](place-catalog-filter.md)を別差分で修正。未読ページも上限付きscanの対象とし、旧応答/通信失敗の誤表示を防止。77 unit / 24 emulator / 8幅UIと通常Nodeをローカル検証。21件の構造化公式情報・運営受入・実本番は別途必要。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
