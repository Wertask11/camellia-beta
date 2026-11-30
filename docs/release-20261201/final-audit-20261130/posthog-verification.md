# PostHog 594848：実着信と新候補を分離

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


既存プロジェクトを読み取り専用で照合した。Insightsやイベント履歴を削除・リセットしていない。

取得できたtyped trendsは2026-11-23〜30 UTCのproduction hostフィルタ付き。11/26にcheck_complete=3・place_view=3、11/30の途中区間にconversation_response_received=2を確認した。これは実着信の事実で、今回候補SHAの受入・新規利用者数・継続率の実績ではない。内部/テスト操作が含まれ得る。別サービスのイベントも同プロジェクトにあるため、プロジェクト全体をCamelliaの成果と数えない。

現在SDKはURLを削る設計なので、$hostが存在しないイベントもある。hostフィルタの0件を全送信失敗と断定しない。新候補ではapplication=camellia / deployment / build_sha / release_versionをイベント生成時に付け、保存済みlegacyイベントを正式版へ付け替えない。デフォルトはbetaで正式公開済みと名乗らない。

課金は初回plus_completeとplus_renewed/plus_cancelled/plus_refundedを分離。明示同意と同じ分析プロフィールUUIDを使用し、サーバーのuidをそのまま送らない。HTTP 200 acceptedとPostHogの実格納を区別する。新dispatcherはOFFのまま。新紹介の成立/装飾イベントは未接続で、旧入場招待を紹介制度の成立と数えない。

本番ファネルの提案：既存Insightsを保管し、正式版のapplication/release_version/deploymentとJST 2026-12-01 00:00以降を条件に新規Insightsを作る。D1/D7/D30はJSTの暦日/初回定義、内部アカウント除外、安定したdistinct_id、$insert_id重複排除を明示する。利用者の自由記述・メール・健康記録は送らない。実測前に継続率や転換率を作らない。

イベント削除やプロジェクト初期化より、版別フィルタの新Insightsを推奨。正式公開時の設定/Insight追加は運営判断後。今回操作していない。
