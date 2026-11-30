# テスト証拠と未検証範囲

監査日：2026-11-30（JST）。候補コード `97054133f6fdd979bf02fb8c12c1ef520803e4c8`。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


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
