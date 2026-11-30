# 開発・ビルド依存も含めた追加修正（PR135）

実装source `11c8e07df9f57b120df2ed43f2c38b294a6f96cd`。baseはPR134の8e21172。変更はpackage.json/lockのみ。アプリの会話、権限、保存形式、無料30回、API URLを変更していない。

|依存|更新前|更新後|目的|
|---|---|---|---|
|tinypool|2.1.0|2.1.2（古い版に限定したoverride）|prototype pollutionからのworker RCE警告。formatter自体の大幅更新は避ける|
|happy-dom|20.14.5系|21.0.4|import aliasによるhost execution、untrusted HTMLのSSRF警告|
|Cloudflare Vite plugin|1.37.1|1.70.2|開発/ビルド依存の修正版へ|
|wrangler|4.92.0|4.169.1|pluginのpeerと修正済みminiflare/sharp等を整合|
|workers-types|4.20260515.1|5.20261129.1|新Wranglerのpeerに整合。型確認も再実行|

最初のinstallはworker型定義のpeer不一致で拒否されたため、必要な型定義を更新した。--force/--legacy-peer-depsで不一致を無視していない。fresh npm ciも成功した。

## 監査結果

|対象|更新直前|更新後|
|---|---|---|
|開発用を含む全体|2 Critical / 5 High / 21 Moderate / 1 Low|0 Critical / 0 High / 21 Moderate / 0 Low|
|本番実行用（omit=dev）|0 Critical / 0 High / 11 Moderate / 1 Low|0 Critical / 0 High / 11 Moderate / 0 Low|

初回監査の「Critical/High 0」は本番実行用の範囲だった。開発用も0だったように見せない。Moderateの全advisoryはJSONに保持しており、安全性の全面保証や正式公開の承認にはしていない。

## 新たに実行した検証

npm ci、lint、typecheck、74/74 unit、21/21 Firestore emulator suites、buildがPASS。同期の通信復帰試験は8e21172の改善を含み、実サーバー再接続後のクラウド保存を確認した。

Chromiumで320/360/375/390/412/430pxの各幅についてFreeの6ケース、会話の6ケース、通知のFree/合成ID12ケースを再実行してPASS。さらに、実際の新buildをローカルWorkerで起動し、Check保存→My→その他→通知入口を6幅で操作しPASS。保存は端末内、外部通信はブロック、サーバーPOSTは0。実Auth/Push/Stripe/OSの受入を代替しない。

ローカルcompiled smokeの最初の案は古いWelcomeの開始ボタンを待って失敗した。実際のARIA表示は採用済みの直接Check画面だったため、現行の気分選択・結果表示・端末保存・通知入口を操作する強い確認へ置き換えた。元の失敗ログも残す。製品のCheckやテストを無効化していない。

新結果はevidence/dev-dependencies。元の75指摘・40項目・37機能は保持し、全体の未接続/実受入をPASSへ変更しない。sourceとpackage-lock SHAを記録し、以前の依存版の合格を流用していない。
