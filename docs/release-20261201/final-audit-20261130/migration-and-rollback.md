# v3/v4保護・統合・ロールバック

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。


## 統合

main→#124依存→#125データ→#126通知→#127決済→#128紹介→#129共有/Place→#130統合試験/監査の順。旧PR84〜104は依存鎖が違い、未取り込みの設計もある。今回、関連コードを個別レビューして必要部分だけ取り込み、旧RC全体をmergeしていない。各PRのbase/headとCIを確認してから次へ進む。

## データ

v3/v4の大規模一括書換えはしない。長会話だけconversation-chunks-v1へ分割し、ヘッダ・parts・owner/index/total・manifest全件を検証する。旧通常会話のread-time互換を維持し、合成の全履歴復元で欠落がないことを確認。不足したremoteを空データと扱わない。dashboard用の直近projectionはbyte制限し、private完全archiveは捨てない。

同期CAS・原本backup・削除lock・tombstoneを維持。途中同期のarchiveSyncInProgress、別ID、古いtabからの再送は拒否する。既存FortuneのcardIdをprofileID変更で引き直さない。旧共通Stripeレコードは無確認で書換えず、mode検証後の追加コピーにする。永久装飾と契約は個人記録削除で消さない。

## ロールバックの条件

本番前に専用IDで新旧データ・2端末・offline・削除・rollback受入が必要。新segmentを書いた後に、segment非対応の930c0d8へ単純に戻す運用はしない。旧readerは復元を拒否し得るため、chunk readerとCAS/tombstone保護を残した互換rollback候補を用意し、専用IDで検証する必要がある。現在この実環境rollback受入は未実施。

障害時は新規Checkout/紹介受付/配信を個別に止め、既存Webhook/Portal/永久権利・私的原本を保持する。利用者データを空snapshotで上書きしない。DB復元は責任者がsnapshotの時点/対象と最近の支払いを突合し、まず別DB/専用IDで検証する。全体復元や古いRulesのdeployを自動実行しない。


## 新規Plus条件のrollback floor（2026-12-01）

新規policy付き有料契約を1件でも発行した後は、少なくともPR136のreader・JST quota・context制限を保持したrollbackが必要。PR135以前のreaderへ戻すと新しいsnapshotを無視して無制限の旧Plusと扱い得る。writerを止めても、読み取り/既存Webhook/Portalと不変snapshotは残す。先に新規受付を止め、mode別の契約/receipt/元のStripe sessionを突合する。snapshotを消して旧プラン扱いへ戻すことは禁止。archive chunkのreader floorは従来どおり別に維持する。実環境rollback受入はまだ未実施。


mode別承認を使った後は、billingConfiguration readerを保持した互換rollbackが必要。旧billing docを消さず、test/live設定は明示操作のみで追加する。新規受付を止めても支払済み台帳は削除しない。Productionのlive権利参照と誤sandbox Portal拒否も残す。詳しくはbilling-mode-approval.md。実環境rollbackは未受入。
