# 本番・Preview・候補コードの区別

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


- main/Production：`930c0d8a84dd331c977f8fb31e72bde5558f5297`。GitHub Deployment `8081382163`（2026-11-26）。今回mainは変更していない。
- 候補：`fix/camellia-final-acceptance-20261130`。本番へ未反映。
- 固定Preview：https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/ 。取得したbranch headは `408073f6f1a7b23d80b63b9f2487eb93b12f2a05`。候補との同一性は成立していない。
- 旧候補420080eのDeployment `8158408628` はHobbyの12関数上限で失敗（ユーザー提供画面で直接特定）。13 API entryから新規billing-analyticsだけをmembership関数へまとめ、public URLはexact rewriteで維持。Webhookやchatは独立のまま。
- 028f8b0のDeployment `8158724171` / `6zngX8BuFM4a4r7GKE7wcNoYQjY8` はsuccess。これはVercel build成功であり、固定Preview/本人ログイン/全機能受入の成功ではない。Node enginesは24.xへ固定し、将来majorへ自動更新される警告も防いだ。
- 固定Previewホスト追加の申請は「The published configuration does not allow this network access.」で拒否された。許可を迂回していない。

## 実際に確認したこと

通常のTLS検証付きHTTPでroot、Privacy/Terms/特商法、manifest、SW、ホーム用アイコンを取得し200を確認。Circleの公開statusはserver/storage/feed準備済み。通知設定の匿名401とCheckout GETの405は認証・メソッド制御であり、故障の証拠にしない。匿名membershipのFree/checkoutReady=falseから有料ユーザーの契約状態を推定しない。

ネイティブChromiumは環境プロキシのCA信頼でERR_CERT_AUTHORITY_INVALID。これはCamellia公開証明書の不備と断定できない。ブラウザ自身のTLS検証を無効化せず、環境のTLS検証付きHTTPクライアントで実レスポンスを取得し、同じ内容をChromiumへ中継して描画した。fixtureへの置換ではないが、ネイティブ通信、ストリーミング速度、認証、PWA/Pushの受入には使えない。

この実応答の描画では6幅で初回Check、Today結果、Discover→Place、会話入口、Myを確認した。追加で2回だけ匿名AIへテスト送信し、両話し方で返答表示を確認。Lactoneはprovider=gemini・responseTimeMs=6312の1例が取得できた。YURAのproviderを個別に照合できていないため、両モデルのLIVE GEMINI PASSとは報告しない。

## 未実施

本人のLINE/Google/emailログイン、実2アカウントCircle、実Moderator/店舗担当、実支払い/返金、実Push、アカウントの実削除、最新候補の固定Preview受入は未実施。過去に受け取った本人の確認を今回SHAのPASSへ転記しない。実OSのキーボード・TalkBack/VoiceOver・低速通信・来店/予約成立も未検証。

証拠：evidence/production-public.json、production-relay/、production-browser/、source-control-baseline.json、candidate-deployment-status.json。

## 固定Previewの今回の反映

同じ固定URLのsource branchを `c8f5045aa5a9f3e7c423b3c935f7f7bad2791803` へfast-forwardで更新した。旧408073fをparentとarchive branchに保全し、force pushはしていない。新PreviewのtreeはCI成功の候補 `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3` と完全一致。旧RCのコードを取り込まず、mainにはmergeしていない。GitHubで当該PreviewのVercel success/Deployment completedを確認した。固定ホストへは環境のネットワーク制限でこちらから接続できず、本人の表示/ログイン受入はまだ未実施。証拠は stable-preview-publication.json と stable-preview-deployment.json。
