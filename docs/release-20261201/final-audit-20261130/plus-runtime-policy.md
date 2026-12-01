# Plus会話条件の実ランタイム接続・第1差分

実装source `249da0cb73f6ebb0ee2442312d29da5af6892177`。baseはPR135。今回の範囲は、承認済みの新契約snapshotを読む側の回数・文脈制御。Stripe Checkoutがsnapshotを作成し、署名済み決済へ結び付ける部分と、購入前の条件確認は後続差分。R-05全体の完了とはしていない。

## 実装したこと

- 業務上のデフォルト値を置かず、version・dailyLimit・historyMessages・historyChars・承認者・ISO承認日時を検証する。日30未満、現在のPrivacy上限8件/500文字を超える値、未知のprompt等は拒否する。これらは技術上の検証境界であり、Plusの採用回数ではない。
- `conversationPolicyRequired` のある新しい支払い記録だけに、保存した条件を適用する。既存paid/operator/referralの基本アクセスへ遡って上限を付けない。過去の有効なoperator/referral権利がある間も保護する。
- Freeと同じ既存JST日次counterを使うため、ID/プラン、thread、YURA/Lactoneの変更で残り回数をリセットしない。新契約のcounterもtransactionで確定する。
- 新契約のsnapshot不備や追加枠の単価承認/期限不備は、追加枠を保留する。Freeの30回は維持し、paidプランそのものをFree扱いにしない。旧Plusはこの追加制御で止めない。
- limiterの判定から、実際にGeminiへ渡すhistoryの件数/文字数を選択する。`0件` が `slice(-0)` により全履歴になることを防ぎ、切り詰めで絵文字の片側を残さない。クライアントが送ったpolicyは使わない。
- 通常の履歴でも同役割の結合が700文字になり得た箇所を500に揃える。保存済み会話を編集・削除する変更ではない。
- APIの汎用categoryは旧clientも理解できる値を保ち、更新clientは具体的なerrorコードを解釈する。Freeは従来どおり30回を案内し、Plusへ誤って30回と表示しない。設定待ちをモデル固有の不具合のように表示しない。
- Safetyはquotaより前の共通応答を維持。本文・承認者・契約IDを分析へ送らず、追加した分析値は固定のerror categoryだけ。

## 検証

新しいローカル試験でlint/typecheck、75/75 unit、22/22 Firestore emulator suites、buildを実行しPASS。新Firestore試験では109項目を確認し、並行送信、JST境界、Free→Plus時の共有counter、snapshot不備、期限切れ価格、旧operator/referralの権利、公開policyから承認者を除くこと、実handlerのモデル切替とcontext上限を検証した。金額や日32回などは明示的なfixtureで、本番の決定値ではない。

Chromiumの320/360/375/390/412/430/768/1280pxの8ケースで、追加枠のエラー表示、旧Free上限との区別、モデル切替時の自動再送なし、元モデルでのretry、利用者発言が重複しないこと、横overflowなしを確認。短いviewportはOSキーボードの合成で、実OSの合格ではない。

証拠はevidence/plus-runtime。実Gemini、実Stripe、実会員の制限変更を実施した試験ではない。新規契約の実付与も行っていない。

## 続ける実装

Checkoutの承認条件と購入前表示へpolicyを結び付け、条件の変更競合を検出するdigest、顧客/モードに結び付いたimmutable contract、canonical Stripe状態からのWebhook適用を接続する。値が未決定なら新規受付を開始しない。旧支払い管理、既存Webhook、個人記録削除後のPortalは止めない。契約条件を稼働させた後のrollbackでも、このreaderを落とさない。
