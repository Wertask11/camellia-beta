# 統合・配備・復旧の確定手順

main基準は `930c0d8a84dd331c977f8fb31e72bde5558f5297`。作業開始後もremote mainは同一。実装順序は #124→#125→#126→#127→#128→#129→#130→#131→#132→#133→#134→#135→#136→#137→#138→#139→#140→#141→今回の文書/承認PR。各headが次の祖先であることを確認する。旧#84〜104全体をmergeせず、#98/99の必要部分は既に現schemaへ個別統合した経路を維持する。

#136 `cc8404580dd84c3d65f0f89dac1271199ad20756`、#137 `6e9de697725fdb6392f95295d5915d2ee1d56693`、#138 `8ad866a2c344a58fc4351e16bb99994a880672f3`、#139 `b741b4877c55266831b62cb1855bc176923b4366`、#140 `d285b40207d10e69bdae7a90b17771f6dce6b910`、#141 `00d9de82cc855f3366c0aa67c51c66c27966b6de`。

## mainへ入れる前

1. 各PRの独立した差分と最終head/CIを保持する。親をsquashして後続commitを重複させない。remote mainが変化した場合は止まり、その変更とのmergeを新たに検証する。
2. 最終候補は全headを欠落なく含む。`git merge-base --is-ancestor <各head> <最終候補>` と `git merge-tree --write-tree origin/main <最終候補>` を確認する。これらはmainの更新・デプロイではない。
3. 最終候補と同じtreeを固定Previewへ発行。前のPreview発行commitを第2親にし、履歴を保ちfast-forwardで更新する。異なる旧Preview treeを混入させず、発行前後のtree一致を照合する。LINE設定は増やさない。
4. 本人の未実施AC結果とB01〜B11を確認する。配信Ready/CIのみで受入完了にしない。

## 承認後の本番反映

1. ここまでの独立PRのレビューを保持し、全てのheadを含む最終候補をmainへ昇格するPRを用意する。最終統合の承認はこの正確なhead/treeとCIに対して受ける。mainへの中間更新で不完全な状態を次々自動配信しないよう、完成候補の本番昇格は一度に行う。
2. 運営がmain merge/Productionコード反映を明示承認した場合のみmerge。承認されたVercel main/ProductionのReadyとsource SHAを確認。今回の作業では実施していない。
3. Rulesは別の現行設定のbackup/diff/承認を要する。`tests/fixtures/schoolpark.firestore.rules`をSchoolPark本番へdeployしない。今回の新財務処理だけのためにRulesを変更する必要はない。
4. 新規課金/実決済、紹介受付、通知の一般配信はそれぞれ別承認。既存本番flagsや既存通知の稼働設定は維持する。Stripe liveの本番Price/key/secret/Portal/modeを確認し、testを本番成功にしない。
5. 本番でFree30、Check/一枚、会話、保存/同期、Circle/Place/共有/紹介/Plus/解約・通知停止を承認された試験対象だけでsmoke。監視/問い合わせ担当が支払い反映待ち・失敗を処理できることを確認し、Go/No-Goを更新する。

## データ保護と復旧

- v3/v4・conversation chunkのread-time互換、CAS、backup、削除lock/tombstoneを維持。一括migration・空snapshotでの上書きはしない。
- 新しい有料snapshotを発行後はPR136のquota/context readerに加えPR137〜140の契約/署名Webhook/mode readerを保持する。新規受付を止めても既存の支払済み権利とPortalは残す。
- 財務cleanupを実行後はPR141の削除marker読取を持つWebhookを保持する。削除済み原本を遅延Webhookで復活させる旧処理へ戻さない。
- 930c0d8へ無条件にVercel Instant Rollbackしない。v4/chunk/新契約/財務markerに非対応のreaderへ戻るため。復旧版はこれらのreaderを保ったまま問題の差分だけをrevertし、専用IDで確認した候補を使う。
- 障害時は承認された担当が新規購入/紹介受付/配信の対象だけを停止。既得永久装飾、会話原本、支払い台帳を消さない。Cloud外へのDB復元は別DB/専用IDで整合を確認してから判断する。
- 財務削除には自動undoは無い。誤りが疑われたらretention pause、対象/監査/法務保全backupを確認し、自己判断でStripe原本や全DBを戻さない。

ローカルの互換/競合/再送保護は今回テスト済み。Productionでのrollback受入は未実施として残す。コード、CI、Preview発行、本人受入、本番反映を別々に記録する。
