# 本番・Preview・候補コードの区別

監査日：2026-11-30（JST）。候補コード `97054133f6fdd979bf02fb8c12c1ef520803e4c8`。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


- main/Production：`930c0d8a84dd331c977f8fb31e72bde5558f5297`。GitHub Deployment `8081382163`（2026-11-26）。今回mainは変更していない。
- 候補：`fix/camellia-final-acceptance-20261130`。本番へ未反映。
- 固定Preview：https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/ 。取得したbranch headは `408073f6f1a7b23d80b63b9f2487eb93b12f2a05`。候補との同一性は成立していない。
- 新候補420080eのVercel Deployment `8158408628` / `dpl_8SioZNi6ZkmvZDxgv4VySasQdhtW` はfailure。GitHubの通知は「inspect --logs」の案内だけで、失敗理由は未取得。Vercelログへの接続なし。推測でbuild原因や設定不良と断定しない。
- 固定Previewホスト追加の申請は「The published configuration does not allow this network access.」で拒否された。許可を迂回していない。

## 実際に確認したこと

通常のTLS検証付きHTTPでroot、Privacy/Terms/特商法、manifest、SW、ホーム用アイコンを取得し200を確認。Circleの公開statusはserver/storage/feed準備済み。通知設定の匿名401とCheckout GETの405は認証・メソッド制御であり、故障の証拠にしない。匿名membershipのFree/checkoutReady=falseから有料ユーザーの契約状態を推定しない。

ネイティブChromiumは環境プロキシのCA信頼でERR_CERT_AUTHORITY_INVALID。これはCamellia公開証明書の不備と断定できない。ブラウザ自身のTLS検証を無効化せず、環境のTLS検証付きHTTPクライアントで実レスポンスを取得し、同じ内容をChromiumへ中継して描画した。fixtureへの置換ではないが、ネイティブ通信、ストリーミング速度、認証、PWA/Pushの受入には使えない。

この実応答の描画では6幅で初回Check、Today結果、Discover→Place、会話入口、Myを確認した。追加で2回だけ匿名AIへテスト送信し、両話し方で返答表示を確認。Lactoneはprovider=gemini・responseTimeMs=6312の1例が取得できた。YURAのproviderを個別に照合できていないため、両モデルのLIVE GEMINI PASSとは報告しない。

## 未実施

本人のLINE/Google/emailログイン、実2アカウントCircle、実Moderator/店舗担当、実支払い/返金、実Push、アカウントの実削除、最新候補の固定Preview受入は未実施。過去に受け取った本人の確認を今回SHAのPASSへ転記しない。実OSのキーボード・TalkBack/VoiceOver・低速通信・来店/予約成立も未検証。

証拠：evidence/production-public.json、production-relay/、production-browser/、source-control-baseline.json、candidate-deployment-status.json。
