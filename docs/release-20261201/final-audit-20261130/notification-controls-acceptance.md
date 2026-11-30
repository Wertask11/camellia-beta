# 通知の保存表示・編集中の保護・Preview全体配信の停止

PR132の入口修正とは別の差分。通知が実際に届かない直接reasonは未確定であり、今回の画面修正を実Push成功へ読み替えない。

|問題|原因|変更|
|---|---|---|
|配信停止中は保存した希望を表示できない|`pushStatus` がready以外でサーバーのpreferences/revisionを捨てていた|停止・設定待ちでも、妥当な保存済み希望とrevisionを復元。配信許可は付けない|
|通知種別の編集中に画面を戻ると選択が戻る|種別のcheckboxだけdirtyを立てず、focus再取得の値が編集中の値を上書きできた|種別の明示編集もdirtyとし保護|
|アカウント切替途中の古い結果|fetch後にだけ所有者を照合し、非同期のJSON読取後に照合していなかった|JSON読取後も同じ所有者であることを確認|
|Previewから本番と共通の全受信者へ送信し得る|通知台帳・設定は共通Firebase。同じCron secret等が設定されると、手動呼出しも全体dispatcherを使えた|Vercel PreviewのCronは認証後にskip。DB/providerへ進めない。Productionの認証付き経路は維持|

通知の希望を保存すること、運営が配信を承認すること、ブラウザで受信を許可すること、実受信を確認することは別。環境変数・配信承認・OS許可を自動で変更していない。

## 試験

実コードを依存fixtureで呼び、停止/承認待ち/設定待ちの保存済み希望、無効な希望の除外、アカウント切替競合、Cron認証、PreviewでDB/provider呼出し0、Productionの既存呼出経路を確認する。最初の所有者切替テストで不具合を検出し、コードを修正して再試験した。失敗した試験を削除していない。

実MyのChromium試験では320/360/375/390/412/430px × Free/合成IDの12ケースで、「その他」内の入口、保存済み頻度の表示、通知種別の編集中focus保護、横overflowなし、書込み0、OS許可要求0を確認する。これは実ログインやAndroid/iOSのPush受信を代替しない。

## 実受入の残り

同じ固定Previewで本人の通知状態の説明文を確認する。`notifications_disabled`、VAPID不整合、未承認config、ログイン/通信失敗は区別する。secretやendpoint本文を送らず、reasonだけ照合する。Previewの一般Cronは使わない。

設定・受信者台帳はまだ環境ごとの独立DBへ移していない。Previewの好みの保存/購読も同じIDの実台帳へ影響するため、専用テストIDのみ使用する。今回のCronガードを環境全体の完全分離と報告しない。一般配信の実行・開始には運営の明示判断が必要。

実装source `4a52abe924e2aab965dd2c884692cf8c342bce6e`。lint/typecheck、74/74 unit、21/21 Firestore suites、build、12 browserケースを新たに実行しPASS。ログと画面はevidence/notification-controls。PR134。

固定Preview publication 8fc04d35（候補4a52abeと同一tree）はVercel successを確認。URLは従来と同じ。通知の実受信/本人受入の結果は未取得。
