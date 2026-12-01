# データ保持・削除の分類

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


本番の保持ポリシー・削除実行は変更していない。公開文書の既存期間は承認原本と実運用を照合する必要があり、今回新しく期間を決めていない。admin SDKの管理者は技術的にprivateデータへアクセスし得るため、client Rulesだけで運営から読めないとは説明しない。

|データ|保存先/所有者|アクセス|保持・法的義務|本人削除との関係/方式・テスト|
|---|---|---|---|---|
|個人profile/Check/Action/Insight|端末・camellia_users/profile/imports等、本人|本人/認可server・管理者|公開文書のサービス期間/終了後期間、原決定照合|個人記録削除対象。tombstone/CAS・別所有者拒否をemulator|
|Memory/Reflection/My Tree|端末とv3/v4 archive、本人|本人/認可server・管理者|同上、無断自動削除なし|個別/全記録削除、復元tombstone、明示Memoryの独立性を試験|
|AI会話|端末・imports/分割segment、本人|本人/認可server・管理者|同上|長会話を完全復元。不足segment拒否。個人記録削除でsegmentsも対象|
|今日の一枚|本体は端末/同期archive、回答は端末profile/date|本人|JST日次・保存記録を維持|cardIdを再利用し、旧ownerの回答を別人へ付けない|
|共有本文/本人履歴|private global partner_shares＋本人履歴|token所持者には選んだ公開投影のみ、owner管理|リンク期限1/7日。公開文書の期限後30日を原承認/実jobと照合|取消/期限/owner削除で読取拒否・本文scrub。削除前の取消失敗では原本を保護|
|紹介code/intent/history|private server ledger・本人history|server/ownerのsafe history|intent10分、その他の保持は要照合|新規受付停止と既得特典を分離。code取消/期限・他owner拒否をemulator|
|紹介identity hash/grant/予算|private server ledger|server/運営のみ|不正再登録抑止と削除義務の判断が必要|原文メールを公開/分析へ送らない。永久権利を台帳削除で失わせない。unknown/reservedは保持|
|永久装飾の選択権/装着|本人admin/decorationsとprofile|server/本人safe API|永久保有の既決定を優先、法務照合|100件超の一覧/claim/equip。個人記録削除で権利を消さない|
|Circle投稿/コメント|Circle server collections、本人公開文|参加者・block/公開範囲・Moderator|個人記録削除とは別。通報/監査の保持要照合|本人編集/削除、Moderator削除・scrub。実個別操作の受入は別|
|Circle通報/操作履歴|server private moderation/audit|Moderator/Adminのみ|安全・法務上の必要期間を要承認|一般利用者から不可。本人の個人記録削除で通報監査を消さない|
|Place公開情報/店舗scope/許諾証跡/監査|place_* server、運営/店舗|公開投影とprivate証跡を分離、自店scope|監査はclosed review/hold/承認期間が必要|停止で新閲覧/共有から非表示。個人記録削除で店舗情報を削除しない|
|Place保存・私的体験|端末/archive、server saved collections、本人|本人/認可server|個人記録の範囲|保存/解除/Reflection/削除・同期をemulator。外部click≠来店|
|Stripe customer/契約/invoice/receipt|mode別billing server＋Stripe|本人Portal・server・運営|公開文書に7年。実際の法令/帳簿要件は運営確認|個人記録削除の対象外。解約/返金は別。testをliveへ昇格しない|
|AI回数/使用量/推定原価/requests|private counters/receipts|server/運営|承認期間・法務hold。推定≠実請求|unknown/未完了/未照合請求を既定保全。請求未照合でも消す例外は別途明示承認が必要|
|通知preferences/購読endpoint/所有marker|本人private profile/admin＋private owner index|本人/server・配信driver|停止/無効購読時除去。配送履歴は別途承認期間|同一端末のowner変更/全停止/無効宛先除去をemulator。実providerは未受入|
|通知配信履歴|private notification_deliveries|server/運営|承認期間・unknown保留|不明配送を無条件再送/削除しない。送信停止後の抑止を試験|
|分析待ち/課金outbox|端末最大7日、server mode別outbox|client SDK/承認server dispatcher|既存の7日とserver運用保持を区別|DNT/optout/owner変更/個人記録削除。送信済みPostHogは別請求|

## 実装済みの削除保護

expiryCleanupは固定コレクションallowlist、承認actor/date/期間、expiresAt基準（明示承認時だけcreatedAt）、100件ページング、dry-run digest、updateTimeとpolicy一致、legal/retention hold、closed review、unknown/未照合保全、audit、pausedを持つ。CLIは任意期間の初期値を自動採用せず、承認JSONを入力する。本番schedule/TTLを新設・有効化していない。expiresAtがあるだけで実削除済みとはしない。

未完：全サーバーデータ開示の自動export、Auth全面閉鎖、法務判断の自動代行、実環境の削除/監査受入。本人の個人記録削除と混同しない。


## 新規Plus契約snapshot（2026-12-01追加）

保存先：SERVER_ROOT/billing_test_conversation_contracts と billing_live_conversation_contracts。所有者は契約本人。内容はowner UID/Auth作成時刻/customer/price/合意したpublic policy・条件版/digest/承認証跡/session/subscription。本人は投影された自分の条件とStripe Portalのみを参照し、DB原本のread/writeは通常ユーザーへ拒否（emulator Rules実試験）。運営・serverだけが財務/提供条件の確認に使用する。会話本文やCheckは入らない。

保持期間・法的義務は未確定のため自動削除対象にしない。個人記録削除では消さず、請求管理を保全する。期限付きsessionや受付停止だけで契約証拠を消さない。既存契約を一括書換えせず、新規契約へ追加する。保存期間の正式決定と、財務原本を安全に扱う削除/異議対応はR-07の運営/法務受入事項。


mode別購入承認はSERVER_ROOT/config/billing_test と billing_live（旧billingはread-only fallback）。ownerは運営、アクセスはserver/運営のみで通常userのread/writeをemulatorで拒否。Price/提供条件/承認者/日時/受付状態の設定で、本人の会話・Checkを含まない。未承認の保持期間/自動削除は追加せず、旧承認は自動削除しない。新たな金融/本人データの一括移行はない。
