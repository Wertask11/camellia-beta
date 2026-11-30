# 中間PRもデプロイできる依存関係へ修復

最終候補だけでなく、PRの各段階を確認したところ、#127〜#129は13関数の古い配置でVercel failureが残っていた。#130以降の12関数化だけでは、前段を順にmainへ入れる際の安全性を満たさないため修正した。本番へは一切merge/deployしていない。

12関数化・公開API rewrite・Node24.x・境界テストを、最初に課金計測を加える#127へ配置した。#128/#129へ上流をmergeし、#130〜#134にも依存関係を順番にmergeした。すべて通常のfast-forward pushであり、force pushも旧履歴の削除も行っていない。既存の試験を一つも削除していない。

#130のsuite一覧だけ競合したため、旧72件が上流71件をすべて含み、重複なしであることをコードで確認して旧72件を保った。#130〜#134は各元headとtree完全一致を確認した。これにより、後続の機能・報告・試験を取り落としていない。

|PR|修復後head|元headとのtree|
|---|---|---|
|#127|1413fd0576ce9630fc44555f18521fb245c940c8|12関数化等だけを追加|
|#128|bc1e28c90e6912060d907f5406300a7774141ccd|同上|
|#129|74aa296b5adfeb2f308d7d1f2aedcaaf2616189c|同上|
|#130|47248dc211c69e11eaf24ebad4b750275d30bac1|完全一致|
|#131|a80d355db5ea5742842584d5fc76362c8c964b93|完全一致|
|#132|e5daee816e25cfff093acc4ec74c130b96d5bbd9|完全一致|
|#133|171be9039c63fd075180d661d0778519066e9df4|完全一致|
|#134|61f39305661721f10ac5849f7a1671f90d7f2387|完全一致（この後は本報告のみ追加）|

各branchに12関数・親の祖先関係・旧headの祖先関係・旧suiteの全包含を確認した。#127の実handler境界テスト、lint/typecheckはローカルPASS。修復後の各SHAについてActions/Vercelを再実行し、古いheadの成功を新headの成功として転記しない。最終確認は配布成果物のfinal-checks.jsonを参照する。

固定Preview 8fc04d35は引き続きVercel successで、表示アプリはsource4a52abe。依存履歴の修復は同URLのLINE登録や機能フラグを変更しない。main930c0d8も維持。修復のbefore/after、tree値はevidence/stack-deployment-repair.json。
