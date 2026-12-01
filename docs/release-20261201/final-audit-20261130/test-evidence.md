> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# テスト証拠と未検証範囲

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


## 最終候補のローカル再実行

コード97054133f6fdd979bf02fb8c12c1ef520803e4c8で再実行。後続の報告書変更をアプリの機能変更として扱わない。

|コマンド/検証|結果|証拠/条件|
|---|---|---|
|npm ci --cache /workspace/.npm-cache|PASS|既定cache権限エラー後にworkspace cacheで再実行|
|npm run lint|PASS|evidence/lint-release.log|
|npm run typecheck|PASS|evidence/typecheck-release.log|
|npm test|PASS 71/71 suites|evidence/unit-release.log。実認証/providerはfixtureを含む|
|JAVA_TOOL_OPTIONS=-Xmx1024m npm run test:firestore|PASS 全20 suites|evidence/firestore-release.log、demo-camellia/127.0.0.1:8185。新規境界34項目を含む|
|npm run build|PASS|evidence/build-release.log。index setupはskipで本番index/Rulesを書き込んでいない|
|npm audit --omit=dev --json|Critical0/High0/Moderate14/Low5|evidence/audit-production-fixed.json。全警告解消ではない|
|python3 tests/free-experience-browser.py|PASS 6幅|browser-free/results.json。synthetic Auth/cloud/provider|
|python3 tests/conversation-v3-browser.py|PASS 6幅|browser-conversation/results.json。3turn→3turn→逆切替、検索/legacy/pagination/再読込/focus/Escape|
|375/390/412/768/1280の旧本人受入|今回のPASSへ転用しない|今回追加指示の320/360/375/390/412/430を実行|
|実Productionの公開ページ/API|部分確認|production-public.json。本人認証/決済/通知なし|
|実ProductionのChromium native transport|未成立|環境CAで停止。サイトの証明書不良と断定しない|
|実応答をTLS検証HTTP中継で描画|6幅・基本導線確認|production-relay。streaming/性能/認証の代替にしない|
|本番AIの少数送信|2例で返答表示|Lactoneはgemini確認、YURAはprovider個別照合なし。20ペア品質評価未実施|
|実Stripe/test購入/実Push|NOT TESTED|外部接続/専用端末の受入なし。fixtureと明記|
|固定Preview|BLOCKED|ネットワーク制約＋候補Deployment failure。新LINE callbackを増やしていない|

GitHub Actionsは#124〜#130の最初のhead（最終420080e）で全7本successを確認。9705413の追加保持保護と報告書commitは別headとしてCIを再確認する。evidence/current-ci.jsonのSHAを参照し、古いsuccessを新headのsuccessへ転記しない。

## 途中の失敗と対応

- default npm cacheの権限/欠落、emulatorの予約ポート8085競合はsetup失敗として保存。workspace cache/8185に修正。
- 新しい「無効購読を除去する」挙動で旧テストの再送期待が失敗。無効宛先へ再送しないこと、明示再登録後は送信できることを検証へ改めた。テストを無効化していない。
- plus_completeだけを期待する旧テストは、更新をplus_renewedとして初回転換から分離する検証に変更。
- 新しいmembership読取をチャット送信回数に数えていたテストfixtureを、API別に区別。status probe失敗時も1回のchat POSTが通ることを維持。
- 同期の通信断復旧試験が途中実行で失敗したため、最終ソースを固定して全体を再実行しPASS。1回の途中失敗を無かったことにしていない。
- lint/typecheckで見つかったeffect内の同期setState、unknown応答型、semantic outputを修正して再実行。

## 性能・アクセシビリティ

最大client chunkは1,400,027 bytes、gzip427,668 bytes（buildのみ）。初回転送量や低速端末のTTIとは同義でない。500kB警告は残る。bundle分割・実ネットワーク/Firestore read費用の計測は追加課題。

6幅の横overflow、会話selectorのfocus/Escape/keyboard/inertとtouchサイズを確認。OS keyboardは縮小viewportによる合成、VoiceOver/TalkBack/実通知は未検証。画像200と描画が実OSキャッシュ更新まで保証するわけではない。

## Hobby上限の追加検証

ユーザー提供画面で上限12関数を確認し、13→12へ修正。追加のbilling-analyticsだけをmembership handlerへexact rewriteし、既存13本の公開URLを維持。chat/free-chat/Webhook/Cron等は既存のnative entryのまま。Node24.xを明示。新テストは12関数予算、通常membership、Cron認証、本人のmode別private設定停止、不正body/未確認メール/曖昧なqueryを検証し、72 suitesへ増加。

028f8b0では新規テストの期待保存先が誤っていてCI失敗。284865eではsort比較関数のlint指摘が残り、1bbbcceで修正した。いずれも修正候補の失敗を隠さず記録。Vercel build自体は12関数化後success。最新SHAのCIはevidence/current-ci.jsonとPR130のChecksを参照。

## 最終コードとCI

候補1bbbcceはGitHub Actions run 46414837068でlint/typecheck/72 suites/Firestore emulator/buildすべてsuccess。同じtreeの固定Preview c8f5045はVercel success。後続の報告書commitはアプリコードを変更していない。ローカルFirestore再実行も20 suites・追加34項目PASS（firestore-hobby.log）。

ローカルブラウザの再現手順（本番へ設定しない）：FREE_USE_FIXTURE=on CHECK_FIRST_FIXTURE=on CHOICE_FLOW_FIXTURE=on VITE_PLACE_ENABLED=off VITE_CIRCLE_ENABLED=off node tests/ux-preview.mjs を起動後、CAMELLIA_BROWSER_WIDTHS='[320,360,375,390,412,430]' python3 tests/free-experience-browser.py。会話はnode tests/conversation-v3-layout.mjs、同じ幅変数でpython3 tests/conversation-v3-browser.py。実Auth/cloud/providerはfixture。

## 追加修正 `44084fae62ad40048038eae97e9d96a04c6e59aa`

予約返却・個人識別保護を含むコードでlint/typecheck・73 unit・21 emulator suites・buildを全再実行。新規20 transactionチェックを含む。evidence/referral-reservationsに実行ログとsourceを保存。合成の成功を実決済/配信/着信には使用しない。通知入口PR132のActions run 46454638969はsuccess、固定Preview publication a594b232は候補593624aと同一tree。本人受入待ち。

## 通知保護追加 `4a52abe924e2aab965dd2c884692cf8c342bce6e`

lint/typecheck・74/74 unit・全21 emulator suites・build・6幅12ケースを再実行しPASS。evidence/notification-controlsにログと画面。最初の新所有者切替テストで実装不備を検出→JSON読取後照合を追加→同じテストで再PASS。実Push/認証の代替ではない。

中間PR127〜129に残ったVercel failureも前段から12関数化し、後段へ履歴を保って伝播した。[stack-integration.md](stack-integration.md)にhead/tree/競合解消を記載。新headのCI/Vercelは再実行し、古い成功を流用しない。main/固定Preview/公開設定は未変更。

新head2b62c6fのCI46461284281で通信復帰試験がFAIL。同期処理を緩和せず、試験用SDKのサーバー応答確認を入れ、再試行後のクラウド実保存まで検証する形に改善。対象試験は再PASS。[sync-recovery-test.md](sync-recovery-test.md)に失敗も追跡。新headは全CIを再実行する。

PR135の依存修正は[dev-dependency-security.md](dev-dependency-security.md)。新依存でfresh npm ci/74 unit/21 emulator/build/30 browserケースを再実行。元の40項目・37機能の実受入不足をこの合格で埋めない。

Plus条件readerの追加差分は[plus-runtime-policy.md](plus-runtime-policy.md)。source249da0cで75 unit/22 emulator suites/8 browserケース/build PASS。業務条件やStripeへの接続を完了したことにはしない。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Place公開候補の条件検索](place-catalog-filter.md)を別差分で修正。未読ページも上限付きscanの対象とし、旧応答/通信失敗の誤表示を防止。77 unit / 24 emulator / 8幅UIと通常Nodeをローカル検証。21件の構造化公式情報・運営受入・実本番は別途必要。


2026-12-01追記：[Previewの新規決済mode境界](preview-purchase-mode.md)を追加。Preview→test / Production→liveをreadinessとservice内部で適用。77 unit/buildを再実行。既存Webhook/Portalは新規受付ガードから分離し、実決済・環境config変更は未実施。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
