# cafe studio みや美：正式掲載の準備と運営操作

**2026-12-03更新。掲載・写真使用・掲載内容は運営者が確認済み。Instagramと予算を反映。本番の店舗登録/審査/公開は、認可された運営アカウントで実行する。**

## 1. 既存Placeと公開状態

既存model/service/operator/PlaceScreenと審査を再利用する。正式掲載listingと公開情報紹介introductionは別。26件の紹介ソースを変更しない。12月3日の公開APIは200、全21紹介/正式掲載0で、みや美の公開slugは404。非公開の登録・監査内容は認証接続がなく未確認。

先頭表示と専用デザインのPR #144はmainへマージ済み。12月3日にProductionのHTML/CSS/JSで新しいfeatureコードを確認。これは店舗が登録・公開済みという意味ではない。前回503はこの時点では再現していない。

## 2. 確認済みデータ

`data/place-listings/cafe-studio-miyabi.draft.json` に、店名・住所・11:00〜18:00/水日祝休・電話・公式サイト・地図、依頼された見出し/紹介文、コーヒー/紅茶/音楽の体験を準備。希望quiet/rest/togetherへ対応。

12月3日に指定されたInstagram `https://www.instagram.com/cafe_studio_miyabi/` と、予算の目安1,000〜2,000円（budget min=1000/max=2000）を反映。これは注文ごとの確定価格・税込/税別を推測したものではない。予約URL/条件、所要時間、提携、広告、特典を作らない。

## 3. 写真と証跡

運営者は本会話で「写真・掲載内容とも確認済み」と回答し、掲載用の写真5枚（カウンター、カップ、アフォガート、外観、音響空間）を提示。本番反映も明示依頼済み。許可の再確認を求めない。

ただしチャット上の表示画像は確認できるものの、現在の実行環境には元ファイル/ダウンロードID/画像URLが渡っていない。元ファイルが取得できるまでimageUrlsは空のままで、存在しないURLや他サイトの別写真・AI画像へ差し替えない。メインはカウンター写真、残りは受領順で準備する。

intake-status.jsonのconfirmedは運営者の報告に基づく受領記録。サーバーの審査承認・公開の実行履歴ではない。写真の使用範囲/権利者/許諾の原証跡参照は運営の非公開管理先へ保管する。掲載了承を広告/提携/特典の許諾に流用しない。

## 4. 運営画面から下書きを用意する

`https://camellia-beta.vercel.app/?open=place-operator` を、既存の運営用アカウントで開く。新たなclaimやRulesを今回付与/変更しない。

1. 運営に公開権限がある場合だけ「みや美の下書きを用意する」が表示される。
2. 押すと、既存Place APIの認証・利用停止検査と、現在のAuth recordのPlace operator/Admin権限を確認する。匿名/一般利用者/店舗scopeだけ/取り消された権限は拒否。
3. 名前/住所/電話/公式URL/slugの全件重複検査と、draftの作成・通常の監査を同じtransactionで実行する。200件超で確認しきれなければ停止する。
4. 同一店舗があれば上書きせず既存を開く。複数候補があれば自動選択を止める。新規draftは予算・Instagram等を入力した状態で編集画面を開く。
5. 許諾済み写真の実URLを設定し保存する。その後は既存draft→review→運営publishを使用する。実画像や証跡が不足すれば既存のREVIEW_REQUIREDで拒否する。下書き準備ボタン自体にはsubmit/publish/claim付与/forceの機能はない。

この経路にFirebase秘密鍵をチャットへ送る操作は不要。API認可が権限の最終境界で、ボタンの表示だけで保護しない。

## 5. CLI（担当者環境の代替経路）

`node scripts/place-miyabi-draft.mjs --plan` は接続なしでpayloadを出す。資格情報のある安全な担当環境で `--check --operator-uid '<既存運営UID>'` なら現在の権限と重複を確認できる。`CAMELLIA_OPERATOR_CHANGE_APPROVED=true ... --apply --operator-uid '<既存運営UID>'` はdraft作成のみ。既存を上書きしない。秘密値/UIDをチャットへ送らない。

## 6. 実装とPR

下書き準備はPR #143。先頭・正式掲載カードはPR #144。latest mainを#143へ統合し、両方のunit suite登録を保持。既存の紹介batch/Flags/Rules/Stripe/Circle/通知は変更しない。既存データの一括移行・削除は行わない。

## 7. 検証

追加APIを含む41 emulator assertionsで、既存26紹介、同時/別slug重複、保存/監査、private visibility、全件確認上限、未ログイン・一般・店舗scope・権限取消・未確認メール・利用停止の拒否を検証。APIからstatusや写真を注入してもサーバーの承認済みdraftだけになる。実認証/実店舗公開の成功ではない。

実PlaceScreen/PlaceEditorを375/390/412/768/1280pxで確認。認証/APIはfixture。375pxでは専用準備ボタン→予算/Instagram入力済みeditor、店舗scopeに専用ボタンが出ないことも検証。既存の先頭カード試験は別suiteで、保存/デモ/運営/広告分離を保護する。

実行コマンドはlint/typecheck/npm test/build、demo emulator（Cloudは予約8085を避け8185）、browser fixture。ローカルFirebase CLIはCI=true/XDG_CONFIG_HOMEをworkspace内に指定し、更新通知の設定保存失敗を避ける。古いevidenceの合格は当時のsource-manifestの範囲であり、新headの合格へ流用しない。最新CIを別途記録する。

## 8. Productionと実URL

現時点でみや美の公開URLは未開通。予定は `https://camellia-beta.vercel.app/?open=place&place=cafe-studio-miyabi`。運営の審査/公開後、Place先頭・許諾写真5枚・予算・Instagram・地図/電話/公式・保存/比較を実確認する。停止/再審査・訂正/削除依頼も既存処理を維持する。

PostHogは実公開後にみや美のplace_view等を確認する。過去の別店舗イベントやfixtureを来店/予約成立として数えない。店頭資料・QRも変更していない。

## 9. 残ること

- 写真5枚の元ファイル（ZIP等）または使用できる画像URLの取得・配置。
- 実際の運営アカウントでの登録・証跡記録・審査・公開。
- 本番の掲載画面と計測の受入。

料金・Instagram・掲載了承・写真許可・掲載文の確認は取得済みで、再確認事項に戻さない。
