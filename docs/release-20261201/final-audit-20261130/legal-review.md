# G. 公開文書と実装の整合性

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


これは弁護士の法的適法性判断ではなく、公開文書・コード・一次資料の照合記録。

本番のTerms/Privacy/特商法はいずれも200。500円/月・Stripe・更新・取消/返金・無料体験の無自動課金、個人記録削除と連携/運営記録の区別、独立紹介/PR/外部リンクの説明を確認した。事業者名・所在地・連絡先は運営が公表した内容を確認する必要があり、こちらで新しく作っていない。

今回候補Privacyには任意の支払い操作計測、送信項目、停止方法、版/配信環境の分析を追記した。新しく分析対象にした事実を隠さず、カード/Stripe識別子/Firebase UIDを送らない。購入同意の版をserverへ記録するが、これだけで最終確認画面の法的要件をすべて満たしたとはしない。

公開文書には紹介終了日2027-03-31・椿の花、運用記録90日/共有30日・決済7年・サービス終了後6か月の表現がある。一方、現会話では終了日・最終デザイン等に未決定の履歴がある。2026-11-25決定という既存コードコメントだけでは、現在の本番承認・契約との一致を保証できない。既存の公表条件や権利を勝手に変更せず、運営の原決定/実設定を照合する。未承認期間を新CLIで自動適用しない。

retention jobは未照合請求/不明usage/法務holdを保全する。期限欄があるだけで実削除済みとはしない。法令の保持義務を推測して支払い記録を削除しない。手動dry-run/承認apply/停止/監査を用意したが本番で実行していない。

一次資料：

- 消費者庁・通信販売/最終確認：https://www.no-trouble.caa.go.jp/what/mailorder/ 、https://www.no-trouble.caa.go.jp/pdf/20241119la02_09.pdf
- 個人情報保護委員会・クラウド/外国制度等：https://www.ppc.go.jp/all_faq_index/faq1-q10-25/ 、https://www.ppc.go.jp/all_faq_index/faq1-q12-4/
- 文化庁・利用許諾の基礎：https://www.bunka.go.jp/chosakuken/keiyaku_manual/1_1_2.html
- Stripe Price：https://docs.stripe.com/api/prices/object
- Stripe pinned API：https://docs.stripe.com/api/payment_intents/object?api-version=2024-06-20

公開情報の事実紹介と写真/説明文の転載は別。個別店舗に提携/許諾があると推定しない。Geminiの契約条件はdataPolicy=unknownから特定せず、無料API/有料APIの実契約と文書を運営が照合する必要がある。
