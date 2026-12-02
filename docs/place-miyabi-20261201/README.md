# cafe studio みや美：正式掲載の下書き

**状態：下書きデータ・安全な登録処理の準備済み。本番Firestoreへの登録・審査・公開は未実行。** 写真と価格帯、店舗による掲載内容の最終確認が不足しているため、正式公開しない。実装環境にはFirebase管理資格情報と本人のログイン状態がなく、非公開レコード/監査へのGETは401だった。

## 1. 調査した現行実装・Production

main `930c0d8a84dd331c977f8fb31e72bde5558f5297` から独立branch。model/service/operator/PlaceScreen/place-mvp/release-setupを読んだ。正式掲載は `listingType=listing`、紹介は `introduction`。正式掲載の公開には実在・掲載許可・写真許可・内容確認の4項目と証跡、写真・価格案内・体験等が必要。役割は既存Place operator/Admin、店舗担当は自店scopeで、公開は運営だけ。

2026-12-01の公開API読取ではPlace有効、紹介21件、正式掲載0件、ページング完了。準備ファイルの26件は変更していない。非公開の5件が実際にどの状態か、運営監査履歴の実内容は確認できていない。公開レコードにはみや美の名前/公式サイト/住所/電話の一致がなく、canonical slugの公開GETは404。これだけで非公開DBに重複が無いとは断定しない。

## 2. 準備した情報

正式名称 cafe studio みや美、福岡県福岡市西区姪の浜6-5-20 2F、11:00〜18:00、水曜・日曜・祝日休、080-9075-5485。公式トップ https://cafestudio-miyabi.amebaownd.com/ の記載を照合。地図は同公式ページのGoogle Mapsリンクと同じ住所へのリンク。

掲載文は運営依頼の案をもとに準備。カテゴリ「カフェ」、希望はquiet/rest/together、タグはコーヒー/紅茶/音楽/一人時間/気分転換。コンサート/イベントの具体的日程や予約条件は作らない。価格・所要時間・数値予算・SNS・予約URLは未入力。予約条件unknown。祝日例外を表せない曜日だけの営業時間は作らず、休業条件を案内文へ明記した。

下書き本体：`data/place-listings/cafe-studio-miyabi.draft.json`。許諾状態の整理：本フォルダの `intake-status.json`。この整理ファイルは公開審査済みという意味ではない。写真・ロゴ・店内画像は取得/生成/転載していない。

## 3. 証跡

|項目|状況|
|---|---|
|realConfirmed|公式サイトによる実在情報を照合済み|
|listingPermission|本タスクで運営者がオーナーの了承取得を報告。非公開の原証跡参照は未添付|
|detailsConfirmed|店舗による掲載名・住所・紹介文の最終確認が未受領。falseのまま|
|photoPermission|写真未提供、権利者/使用範囲/許諾証跡なし。falseのまま|
|提携・広告・特典|別の許諾/契約を受領していない。partnerStatus=none、sponsored=false、特典なし|

## 4. 登録手順（既存権限のある担当者用）

秘密のJSON・認証token・UIDをチャットへ送らない。権限付与スクリプトを今回の登録の代わりに実行しない。

1. `node scripts/place-miyabi-draft.mjs --plan`：資格情報なしでpayloadを確認できる。Firebase接続・保存なし。
2. Firebase資格情報を安全な担当者環境だけに用意し、`node scripts/place-miyabi-draft.mjs --check --operator-uid '<既存運営UID>'`。現在のAuth recordにPlace operator/Admin claimがあることを確認する。新しいclaimは付与しない。Auth無効化、アプリ側の利用停止、未確認のメール認証も拒否する。
3. `existing` が出たら、そのslugを既存の掲載管理で確認する。紹介・公開・停止済みを含めて上書きしない。既存レコードを正式掲載へ変更する場合は、本人の管理画面で内容を確認してdraftへ戻す。
4. `would_create` の場合、承認された担当者が `CAMELLIA_OPERATOR_CHANGE_APPROVED=true node scripts/place-miyabi-draft.mjs --apply --operator-uid '<既存運営UID>'` を実行。既存PlaceServiceのsaveを使い、重複照合と作成を同じtransactionで行い、通常の運営監査を残す。200件超で全件確認できない場合は停止し、最初のページだけで進めない。
5. 何度実行しても公開/更新/復活はしない。通常の管理画面 `https://camellia-beta.vercel.app/?open=place-operator` でdraftを確認する。既存権限が無ければ担当責任者の判断を要し、今回自動付与しない。
6. 写真の原本/公開URL、権利者・使用範囲の許諾、価格帯、店舗の最終確認を揃える。証跡原文は非公開の管理先に保管し、Git/public画像フォルダへ入れない。電話予約の条件やSNSは確認できるまで空欄でよい。
7. 内容を保存しdraft→review→運営publish。4項目を実確認した場合だけtrueにし、listingEvidence/photoEvidenceへ非公開の参照情報を入力。掲載了承を写真許可や提携確認に流用しない。

このCLIはビルド・API・seed batchから呼び出さない。既存26件の紹介batch、flags、Rules、料金、Circle、通知設定へ手を加えない。

## 5. 公開後に残る受入

現時点で公開URLはない。予定URLは `https://camellia-beta.vercel.app/?open=place&place=cafe-studio-miyabi` だが、公開GETは現在404で、利用できる掲載URLとして宣伝しない。

公開後に公開APIが200となり、許諾済み写真・正式名称・住所/営業時間/公式/地図・絞り込み・保存・比較・Free/Plus差分を375/390/412/768/1280pxで実確認する。停止はsuspend、再公開は編集save→draft→review→運営publishを通す。停止/個人保存/公開情報の分離、訂正・削除依頼窓口を確認する。架空の来店/予約成立を集計しない。

店頭の既存資料とQRは変更していない。将来QRに流入識別子を付ける場合も個人情報・Check本文を入れない。SchoolParkホームページには、本人が指定した「資料設置・掲載了承」の事実と正式掲載準備中を分けて載せる。

## 6. テストと限界

71 unit suites、lint/typecheck/buildを実行。新規のdemo emulator 30項目、既存Place公開/保存/停止/再審査・紹介・Circle連携の4組を実行。旧standalone Place testは現行の4項目審査に対応していなかったため、架空fixtureの証跡を明示し、未確認拒否を残したまま更新した。検証を無効化していない。

Cloudの予約port8085を使わず、4組は一時コピーのportだけ8185へ置換して実行。元ファイルのhashを保存して同一性を確認。CIの通常runnerは既存8085を使う。実端末・実認証・本番登録/公開の成功ではない。

実際のPlaceScreen/PlaceEditorを375/390/412/768/1280で確認。認証/APIはローカルfixtureで、実API/分析送信0。みや美はテスト中も公開しない。最初のブラウザ試験は入力欄の検索方法を修正し、役割/名前で実際の値を再確認した。

PostHog594848のPlace着信は既存の福岡市美術館のイベントを読取確認（2026-11-26）。みや美の公開・閲覧・来店実績には数えない。新規イベントや偽の閲覧数を作成していない。みや美の着信確認は実公開後に行う。
