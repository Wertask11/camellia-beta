# 初回75件の監査後に追加で確認した問題

既存75件はaudit-comparison-75.md/findings-75.jsonに全件保持する。次は追加発見であり、過去の指摘件数や過去の合格を変更していない。

|ID|優先度|確認した問題|原因/修正|検証|実環境|
|---|---|---|---|---|---|
|NOT-09|P2|My→その他に通知が無い|中段配置とFreeの入口省略。PR132でその他へ集約し基本利用を妨げない無料ID導線を用意|6幅×Free/合成ID、12ケース|本人の追加確認待ち|
|NOT-10|P2|停止中に保存済み希望が表示されない|clientがready以外でpreferencesを捨てていた。PR134で妥当な希望/revisionも復元|実clientのfixture、実Myで表示確認|本番未変更|
|NOT-11|P2|通知種別の編集中にfocus更新で戻る|checkboxだけdirty未設定。PR134で編集を保護|実Myの6幅、focus応答後に選択残存|本番未変更|
|NOT-12|P1 境界|所有者切替中の古いJSON結果を採用し得る|await response.json後の所有者照合不足。PR134で再照合|新テストが最初FAIL→同条件の修正後PASS|実データ漏洩は観測していない|
|NOT-13|P2 運用|Previewから共通全受信者へCronを実行し得る|台帳/config共通。PR134でPreviewの一括配信をDB/provider前にskip|有効/無効secretと環境を合成検証、PreviewのDB/provider呼出0|一般配信は未実行。台帳全体の環境分離ではない|

通知の実配信が停止した直接reasonは未確定。これらのコード修正から、Vercel/運営設定/OS受信が成功したとは判定しない。

|追加ID|優先度/範囲|確認と対応|未受入|
|---|---|---|---|
|TST-01|P2 試験の再現性|CI46461284281で通信復帰直後の同期試験がFAIL。実SDKサーバー応答を待ち、再試行後のクラウド保存まで検証。8e21172のCI再実行はsuccess|実OSの通信切替ではない|
|DEV-01|Critical/High advisory（開発依存）|全依存2 Critical/5 Highが残っていた。PR135で更新し、全依存・本番用とも0 Critical/High。fresh全試験と30 browserケースPASS|Moderate全体21、本番用11が残存。実Auth/決済/Pushは別|


## BIL-15（P1）：Previewがliveキーで新規購入を開始できる経路

元75項目と別の追加8件目。実際の誤課金/設定漏洩は未確認。Preview/test・Production/liveのmode一致を新規受付に追加し、単体のmode行列と77 suitesを実行。既存Webhook/Portal/権利を止めない。preview-purchase-mode.mdと新headのCIを参照。


## BIL-16（P1）：test/liveの購入承認設定が共通

追加9件目。台帳分離後もconfig/billingがPrice1件しか持てず、Previewのテスト設定と本番設定が衝突し得る。mode別reader/CLIを追加し、旧承認はread-only fallback。通常ユーザーの設定操作を拒否、同時distinct Priceと片側停止/両Webhookをemulatorで検証。実設定は未変更。

## BIL-17（P1）：Productionのtestキーで本番権利が隠れ、誤ったPortalを開ける

追加10件目。確認済みlive権利/contextを読み続け、Productionではsandbox管理へ誘導しない。test表示も画面へ明示。実際の誤課金・解約や権利消失が起きたとは確認していない。billing-mode-approval.mdの21追加assertionsと新head CIを参照。
