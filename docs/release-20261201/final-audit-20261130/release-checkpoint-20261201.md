> **後続の12月1日更新**：[残存障害の対応表](../closeout/release-completion-report.md)。通知受信・Stripe test4操作は本人確認済み、提示済み数値も承認済み。以下は過去時点の記録で、未確認の欄を現在の判定へ流用しない。

# Camellia 最終改修チェックポイント｜2026-12-01

**総合判定：NOT READY / 正式リリース NO-GO。** 今回の改修と自動検証は完了し、固定Previewの配信はReady。実Stripe、実通知、最新コードでの本人受入、運用・法務・未決定値は未合格。本番公開・課金開始・紹介受付・通知送信を実施していない。「追加開発が一切不要」「P0/P1=0」とは判定しない。

|対象|最新の根拠|
|---|---|
|アプリ実装source|`75cbd7be51b0d1180988c21bec4c42bfcd4b223f`|
|コードを検証した候補head|`c1ea6898d53b4b5f378321021d77943a50d5bfbf`（最終報告だけの追記commitとは分ける）|
|固定Preview発行|`43d6cb36446a0114f9ed9f49f11a31a86ab9e37b` / Vercel SUCCESS|
|固定Preview URL|https://camellia-beta-git-codex-camellia-alpha-relea-161533-school-park.vercel.app/|
|main / 最新Production deployment|`930c0d8a84dd331c977f8fb31e72bde5558f5297`（本作業で変更なし）|
|今回mergeしたPR|無し。#124〜#140はdraftの依存列|
|最新の追加PR|#136 runtime / #137契約 / #138 Place検索 / #139新規購入mode / #140承認設定mode・本番権利|

## 修正内容

1. **通知入口**：My中段の配置とFreeへの入口省略を修正し、My→その他→通知へ統一。停止中の保存済み希望、編集保護、owner切替後の応答、Preview全員配信の防止も保持。Freeでは無料IDの理由を説明する。通知停止の直接reasonと実OS受信成功はまだ確認していない。
2. **Plusの会話条件**：運営が承認した上限/文脈を確認quoteへ表示し、本人が確認したdigestを必須にする。Stripe Checkout・署名Webhook・不変契約・runtimeの日次枠/送信文脈まで接続。新しい設定で旧契約を置き換えず、既存運営/紹介権利とFree30回を保護する。モデル/会話/ログインで回数をリセットしない。
3. **購入事故の防止**：二重操作は同じintent。結果不明だけで新規契約を作り直さない。owner/mode/price/完了session/subscriptionが一致しないものは保留。既存WebhookとPortalは新規受付停止から分離する。
4. **テスト/本番の整合**：新規購入はPreview=test、Production=live。承認設定もbilling_test / billing_liveを優先し、旧設定はread-only fallback。testの変更がliveの承認を上書きしない。Productionに誤ってtestキーが入っても確認済みlive権利/contextを保持し、誤ったsandbox Portalを案内しない。テスト決済はUIへ明示。
5. **Placeの検索**：最初の20件だけのブラウザ絞り込みを、上限付きの公開カタログ検索へ接続。0件scanでも続きがあれば検索を継続できる。古い検索応答を無視し、通信失敗を0件と断定しない。不明な料金/時間等で条件一致を作らない。本人savedの範囲と公開停止を保護。
6. **継承した改修**：長会話/v3-v4/CAS/backup/tombstone、Fortuneカード保護、紹介の専用枠/予約返却/永久装飾、共有の取消/失効/履歴、Mode別財務/任意分析、依存更新、12関数化などを取りこぼさず候補へ統合した。旧PR群を丸ごとmergeしたものではない。

仕様/証拠：[Plus runtime](plus-runtime-policy.md)、[契約接続](plus-contract-binding.md)、[Place検索](place-catalog-filter.md)、[新規購入mode](preview-purchase-mode.md)、[承認modeと本番権利](billing-mode-approval.md)、[通知入口](notification-entry-acceptance.md)、[通知保護](notification-controls-acceptance.md)。

## 検証結果と範囲

|検証|結果|範囲・限界|
|---|---|---|
|lint / typecheck|PASS|GitHub qualityとローカル|
|unit|77/77 suites PASS|定義済みの全suiteを再実行|
|Firestore emulator|25/25 suites PASS|実ローカル取引・Rules。Auth/providerは合成|
|build|PASS|Node24、native API12関数。Preview発行もVercel SUCCESS|
|今回の購入・Place UI|320/360/375/390/412/430/768/1280 PASS|actual React/client + 合成API/Auth。実OSではない|
|コンパイル済みアプリ|320/360/375/390/412/430 PASS|Worker/React起動、Check端末保存、My→その他→通知入口。外部通信を遮断、server POST0|
|新規の取引assertions|runtime109 / 契約66 / Place16 / mode21|合成データ。実Stripe決済/実請求/本番操作ではない|
|依存監査（12/1再取得）|全依存Critical0/High0/Moderate21、production用Critical0/High0/Moderate11|警告0や侵入試験完了を意味しない|
|PR #124〜#140|全17headの最新CI / Vercel SUCCESS|報告書追記前の17head。最終docs headの状態はexportのfinal-checks.jsonで再照合|

証拠は[evidence/final-20261201](evidence/final-20261201)と各差分のevidence。初回失敗のログも保存し、試験を無効化していない。過去の本人確認を新しいSHAの受入へ流用していない。

## 本番の現在状態

GitHubの最新Production deploymentとmainは930c0d8。今回のHTTP公開readではトップ/Privacy/Terms/manifestは200。会話の公開状態はenabled=true / rateLimitMode=firestore / dataPolicy=unknown。これはGemini成功の確認ではない。未ログインmembershipはFree/checkoutReady=falseの200、正しい通知設定URLはLOGIN_REQUIREDの401で、いずれも認証済みの動作確認ではない。

公開Placeは2ページで**21件、独立紹介21件、partner0、写真0**。構造化の料金/所要時間/営業時間/予約URLはいずれも未整備だった。提携0件だけを理由に独立紹介を公開停止する必要はない。条件検索と推薦の質には公式情報の補完が必要。

## 未実装・未接続・未検証・未決定

* **実接続/未検証**：Stripeテストモードでの購入→Webhook→更新/失敗→解約/返金→記録削除後Portal、実通知の許可/購読/配信/停止、最新コードのLINE/email/Google/2端末/削除/Circle2人/Moderator/店舗担当を未受入。ローカル合成の成功をここへ転用しない。
* **接続制限**：このCloud環境から固定PreviewはCONNECT403。接続先追加も「The published configuration does not allow this network access.」と拒否された。申請は承認待ちではない。経路を迂回せず、固定Previewの本人受入を未確認に保った。
* **未決定**：紹介月予算/専用AI枠/終了日/4人目以降の新規特典/他試用との重複/装飾最終デザイン、Plus上限/文脈、データ種別の保持期間。提案値は[proposed-settings.md](proposed-settings.md)で比較しただけで適用していない。テストの32/34回等は業務値ではない。
* **未完成の運用**：財務原本を含む全データの保持・削除方針と本番削除運用は未完成。既存の期限削除CLIは承認/dry-run/digest/holdを検証済みだが、全財務原本が自動削除できるとはしていない。法務確認後に必要な削除方式・対象の確定と受入が残る。既にある公開文書の30日/90日/7年/紹介終了日等との整合も未確認。未承認の消去やTTL運用は開始しない。
* **未整備**：21件のPlaceの公式構造化情報、店舗担当の実受入、必要な掲載/写真の証跡。架空店舗・無許可写真を足していない。
* **未検証**：本番Rules/IAM/claims、互換rollback、実Gemini品質/速度、原価と請求書の照合、新コードのPostHog594848着信、実iPhone/Android OS keyboard/VoiceOver/TalkBack/低速通信。D7/D30や有料転換の実績は作っていない。

[未解決一覧](unresolved-blockers.md)、[運営runbook](operator-runbook.md)、[外部依存](external-dependencies.md)、[rollback](migration-and-rollback.md)。

## 判定

|段階|判定|
|---|---|
|今回の改修コード・自動検証|PASS（記載範囲）|
|CODE COMPLETE（全機能総合）|PARTIAL。全体の開発完成/追加開発不要とは断定しない|
|INTEGRATION COMPLETE|候補の依存統合はPASS。main未統合|
|PREVIEW ACCEPTED|未合格。配信Readyと本人受入は別|
|EXTERNAL BLOCKED|YES|
|PRODUCTION READY|NOT READY|
|正式リリース Go / No-Go|NO-GO|

本番merge/deploy、Rules、custom claim、新規課金、紹介受付、通知送信は運営の明示判断を待つ。既存の本番フラグを勝手に切り替えていない。

## 全17 PR（コード検証時点）

|PR|branch|head|CI / Vercel|
|---|---|---|---|
|[#124](https://github.com/Wertask11/camellia-beta/pull/124)|fix/camellia-dependencies-20261130|`ba420824830b4ccd458ef898fc9c51bb8f3b05a5`|SUCCESS / SUCCESS|
|[#125](https://github.com/Wertask11/camellia-beta/pull/125)|fix/camellia-data-protection-20261130|`efb62bf0b6e32a8b6bde92fdfecfb9d27946d7fd`|SUCCESS / SUCCESS|
|[#126](https://github.com/Wertask11/camellia-beta/pull/126)|fix/camellia-notifications-20261130|`7ca7fd66dcaa15e1d0a871b3a1d07415f8f1efe2`|SUCCESS / SUCCESS|
|[#127](https://github.com/Wertask11/camellia-beta/pull/127)|fix/camellia-billing-safety-20261130|`1413fd0576ce9630fc44555f18521fb245c940c8`|SUCCESS / SUCCESS|
|[#128](https://github.com/Wertask11/camellia-beta/pull/128)|fix/camellia-referral-runtime-20261130|`bc1e28c90e6912060d907f5406300a7774141ccd`|SUCCESS / SUCCESS|
|[#129](https://github.com/Wertask11/camellia-beta/pull/129)|fix/camellia-sharing-place-20261130|`74aa296b5adfeb2f308d7d1f2aedcaaf2616189c`|SUCCESS / SUCCESS|
|[#130](https://github.com/Wertask11/camellia-beta/pull/130)|fix/camellia-final-acceptance-20261130|`47248dc211c69e11eaf24ebad4b750275d30bac1`|SUCCESS / SUCCESS|
|[#131](https://github.com/Wertask11/camellia-beta/pull/131)|fix/camellia-referral-observation-20261130|`a80d355db5ea5742842584d5fc76362c8c964b93`|SUCCESS / SUCCESS|
|[#132](https://github.com/Wertask11/camellia-beta/pull/132)|fix/camellia-notification-entry-20261130|`e5daee816e25cfff093acc4ec74c130b96d5bbd9`|SUCCESS / SUCCESS|
|[#133](https://github.com/Wertask11/camellia-beta/pull/133)|fix/camellia-referral-reservations-20261130|`171be9039c63fd075180d661d0778519066e9df4`|SUCCESS / SUCCESS|
|[#134](https://github.com/Wertask11/camellia-beta/pull/134)|fix/camellia-notification-controls-20261130|`8e211727ed92759ff84249550885ee8cefe27f30`|SUCCESS / SUCCESS|
|[#135](https://github.com/Wertask11/camellia-beta/pull/135)|fix/camellia-dev-dependencies-20261130|`35ac7a8f16d3a3d7306a82e7999b6b8c3f36bf55`|SUCCESS / SUCCESS|
|[#136](https://github.com/Wertask11/camellia-beta/pull/136)|fix/camellia-plus-runtime-policy-20261201|`cc8404580dd84c3d65f0f89dac1271199ad20756`|SUCCESS / SUCCESS|
|[#137](https://github.com/Wertask11/camellia-beta/pull/137)|fix/camellia-plus-contract-binding-20261201|`6e9de697725fdb6392f95295d5915d2ee1d56693`|SUCCESS / SUCCESS|
|[#138](https://github.com/Wertask11/camellia-beta/pull/138)|fix/camellia-place-catalog-filter-20261201|`8ad866a2c344a58fc4351e16bb99994a880672f3`|SUCCESS / SUCCESS|
|[#139](https://github.com/Wertask11/camellia-beta/pull/139)|fix/camellia-preview-purchase-mode-20261201|`b741b4877c55266831b62cb1855bc176923b4366`|SUCCESS / SUCCESS|
|[#140](https://github.com/Wertask11/camellia-beta/pull/140)|fix/camellia-billing-mode-approval-20261201|`c1ea6898d53b4b5f378321021d77943a50d5bfbf`|SUCCESS / SUCCESS|

#98の削除後管理、#99のPlus条件等は新しいmode分離/現行schemaに合わせて個別に実装・検証した。元のPRと新しい依存列を二重にmergeしない。#124→#140の順序と実コード差分を確認する。

## 元の全件表

[75件の比較](audit-comparison-75.md)・[75件JSON](findings-75.json)・[追加10件](new-findings-20261130.md)・[採用済み40項目](release-completion-report.md)・[37機能の受入表](feature-acceptance-matrix.md)。省略せず引き継ぐ。各初版のSHAと、今回差分のsource/証拠は区別した。
