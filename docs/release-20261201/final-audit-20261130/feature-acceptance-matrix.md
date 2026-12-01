> **後続の12月1日更新**：[残存障害の対応表](../closeout/release-completion-report.md)。通知受信・Stripe test4操作は本人確認済み、提示済み数値も承認済み。以下は過去時点の記録で、未確認の欄を現在の判定へ流用しない。

> **2026-12-01最新**：[release-checkpoint-20261201.md](release-checkpoint-20261201.md)。source 75cbd7b / 固定Preview 43d6cb3 Ready / main 930c0d8 未変更。77 unit・25 emulator・build成功。正式リリースNO-GO。以下の初版/追記のSHAと実受入範囲は区別する。

# B. 全37機能の受入表

監査日：2026-11-30（JST）。候補コード `1bbbcce9aacc5135ea7eebe688fb75b8f7c96eb3`（初版検証9705413からのデプロイ修正を含む）。本番基準 `930c0d8a84dd331c977f8fb31e72bde5558f5297`。

PASSは記載した検証の範囲だけ。全体の正式公開判定はNO-GO。実認証の過去の本人確認は今回SHAのPASSへ流用していない。Production欄は旧本番、候補の自動試験とは別。

|機能|実装|自動テスト/内容照合|Preview|Production|外部依存・残課題|判定|判定範囲|
|---|---|---|---|---|---|---|---|
|1. 初回利用・オンボーディング|登録なし・体験後に保存|PASS：free-experience / choice / email（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|公開の初回Checkまで確認|認証後の完走は最新候補未受入|PASS|全体完成の判定ではなく右記の範囲限定|
|2. Today|One Flowと本人調整を維持|PASS：today-one-flow / daily-flow / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|Check後の提案と次画面を確認|実際に役立ったかは未測定|PASS|全体完成の判定ではなく右記の範囲限定|
|3. Check|既存5気分・任意詳細を維持|PASS：check-entry / check-ui / free-experience（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|気分選択→保存→結果を確認|実認証後の保存は未検証|PASS|全体完成の判定ではなく右記の範囲限定|
|4. 今日の一枚|保存済cardId優先・JST日次・Check後|PASS：fortune / final-release / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|入口を確認、今回は本番draw未実施|ID移行後の実機再表示|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|5. Camellia AI|bounded context・共通Safety・既存stream|PASS：gemini / stream / model / runtime（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|未登録の返答を2回確認|品質評価・実原価照合・実端末stream|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|6. YURA|気持ちをほどく話し方を維持|PASS：conversation-model / browser-conversation（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|返答表示、providerの個別証跡は未取得|liveの20ペア比較未実施|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|7. Lactone|考えを整える話し方を維持|PASS：conversation-model / browser-conversation（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|provider=gemini、返答表示、6312msの1例|1例を速度保証や品質合格としない|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|8. Discover|写真・行動選択・Place入口を維持|PASS：phase1 / choice-journey / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|一覧・Placeへの移動を確認|クリックから実際の行動価値は未測定|PASS|全体完成の判定ではなく右記の範囲限定|
|9. Recommendation|硬い条件を勝手に緩めない|PASS：recommendation / quality-place（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|既存候補表示のみ確認|公開21件の構造化条件は全件不足|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|10. Insight|件数・期間・事実/仮説・少数時保留|PASS：gentle-insights / reflection（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|少数データの保留表示のみ確認|継続データの実利用価値は未測定|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|11. Action|選択・完了・あとで・振り返りを維持|PASS：choice-journey / daily-flow / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|候補表示のみ、今回本番完了は未実施|実行・翌日連鎖の受入|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|12. Reflection|v4・任意入力・削除tombstoneを維持|PASS：completion-data / completion-sync / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|最新候補は未検証|実アカウント双方向同期・同時更新|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|13. Memory|明示保存だけ・自動共有/送信なし|PASS：conversation-v2 / completion-data / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|最新候補は未検証|実機保存・復元・個別削除|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|14. My Tree|点数なし・永久装飾の全ページ管理|PASS：tree / activation / final-release / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|最新候補は未検証|実アカウント装飾と削除の受入|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|15. My|端末内記録と無料ID引継ぎを表示|PASS：free-experience / backup / browser-free（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|未登録Myと引継ぎ入口を確認|実認証後の記録保護|PASS|全体完成の判定ではなく右記の範囲限定|
|16. Camellia ID|メール確認・同意後の移行を維持|PASS：email-id / handover / emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|最新候補は未認証|本人の実メールリンク・別端末|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|17. LINEログイン|既存callback・既存UIDを維持|PASS：auth-callback / check-first / emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|今回本人ログインなし|本人のLINEで固定Preview受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|18. Googleログイン|既存popup/redirect・既存UIDを維持|PASS：email-auth-boundaries / auth / emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|今回本人ログインなし|本人のGoogleで固定Preview受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|19. 記録の引き継ぎ・同期|長会話の分割・v3/v4・不完全復元拒否|PASS：profile-restore / completion-sync emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|今回実アカウントなし|同一ID複数端末・競合・回線復旧|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|20. 個人記録の削除|原本保護・停止/取消成功後・契約は別|PASS：camellia-delete / completion-sync emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|本番データを削除していない|専用IDで再ログインと別端末の復活防止|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|21. Place|実在紹介・最新詳細・地図・端末内保存|PASS：place / operator / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|21件の公開紹介・0提携を確認|条件データ補完・実担当者受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|22. Circle|既存参加/投稿/コメント/通報/Blockを保護|PASS：phase1 / circle-place / operator emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|公開statusのみ、実2人操作なし|最新候補で2アカウント/Moderator|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|23. Camellia＋|既存権利を保持・不明をFreeと表示しない|PASS：commerce / member-free-limit / billing（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|匿名Free表示のみ|Plus拡張条件と有料価値の承認|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|24. Stripe決済|Price実照合・canonical invoice・mode別台帳|PASS：stripe / billing / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|実Stripe接続・購入なし|Stripeテスト購入→失敗→更新→返金|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|25. 支払い管理・解約|本人確認のみのPortal・受付停止と分離|PASS：billing / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|実Portalなし|記録削除後の実Stripe Portal|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|26. パートナー共有|明示選択・期限・匿名読取・全履歴取消|PASS：commerce / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|発行していない|実発行→匿名閲覧→取消・独立運用設定|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|27. 友だち招待|メール/匿名登録proof・履歴/取消・説明分離|PASS：referral / activation / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|受付のenv flagのみ確認|実新規登録・承認済キャンペーン・計測|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|28. Plus無料体験|7日・無自動課金・既得権維持|PASS：referral / trial-ai emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|実付与なし|予算・AI枠・重複/4人目条件の照合|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|29. 紹介者の永久装飾|月3件・永久権利・100件超ページング|PASS：activation / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|実付与/実装飾受入なし|デザイン承認と実My Tree受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|30. 通知|原因別UI・鍵整合・8端末・停止・日次重複|PASS：webpush / activation / final-release emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|認証前401だけで原因断定不可|Vercelログ・専用実端末の許可/配信/停止|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|31. 運営管理機能|scope・審査・監査・権限境界を維持|PASS：operator / place / circle emulator（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|実権限で操作していない|既存Moderator/店舗担当による受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|32. PostHog|既存594848維持・版別タグ・課金任意同意|PASS：analytics privacy/delivery / final-release（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|既存production hostの実着信を読取確認|新SHAの着信・紹介成立/装飾計測・JST集計|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|33. 利用規約|既存公開規約を読取、契約条件は勝手に変更しない|NOT APPLICABLE：自動試験による適法性の判定はしない。静的内容照合のみ|NOT TESTED：固定Preview build Ready・本人受入待ち|200・制定日と公開文書を確認|紹介終了日/デザイン/保持運用と承認照合|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|34. プライバシーポリシー|任意課金計測・版別分析を候補文書へ追記|PASS：PII allowlist / boundary tests（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|既存文書200、新追記は未反映|新処理の法務/運営確認、保持ジョブ受入|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|35. 特定商取引法に基づく表記|500円/月・Stripe・解約/返金等を確認|NOT APPLICABLE：自動試験による適法性の判定はしない。静的内容照合のみ|NOT TESTED：固定Preview build Ready・本人受入待ち|200・公開情報を確認|事業者情報・電話開示・最終確認画面の運営確認|BLOCKED|全体完成の判定ではなく右記の範囲限定|
|36. 問い合わせ・訂正・掲載停止導線|公開メール導線と掲載停止を維持|PASS：place / operator tests（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|掲載の訂正窓口と公式リンクを確認|実問い合わせは送っていない、運用担当受入|NOT TESTED|全体完成の判定ではなく右記の範囲限定|
|37. PWA・スマートフォン利用|manifest・icons・SWを維持|PASS：6幅2シナリオ、キーボード縮小は合成（法務文書は内容照合のみ）|NOT TESTED：固定Preview build Ready・本人受入待ち|公開asset200・6幅の実応答描画|Android/iOS実OS通知・読み上げ・低速本番|BLOCKED|全体完成の判定ではなく右記の範囲限定|

Public browserの実応答はTLS検証付きHTTP中継でChromiumに描画したもの。ネイティブ経路は環境CAで停止し、TLS検証を無効化していない。実OS・実認証・streaming性能を代替しない。

## 追加差分の追跡

元の全項目は上記に保持。通知入口はPR132で修正し6幅12ケースを追加確認。紹介の成立/装飾計測はPR131、未使用予約枠の承認付き返却は後続で追加実装した。新しいローカル再実行は73 unit/21 emulator suites/build PASS。実配信・新イベント着信・Plus契約policy等の残課題はPASSへ変更していない。sourceと証拠は[通知入口](notification-entry-acceptance.md)・[紹介予約枠](referral-reservation-acceptance.md)を参照。

最新の通知保護PR134の追加検証は74 unit/21 emulator suites/build/12 browserケースPASS。元の40項目と37機能の実環境未受入は変更しない。[追加通知](notification-controls-acceptance.md)と[追加指摘](new-findings-20261130.md)を参照。

PR135の依存修正は[dev-dependency-security.md](dev-dependency-security.md)。新依存でfresh npm ci/74 unit/21 emulator/build/30 browserケースを再実行。元の40項目・37機能の実受入不足をこの合格で埋めない。

Plus条件readerの追加差分は[plus-runtime-policy.md](plus-runtime-policy.md)。source249da0cで75 unit/22 emulator suites/8 browserケース/build PASS。業務条件やStripeへの接続を完了したことにはしない。


2026-12-01追記：新規Plusの確認quote・不変snapshot・署名Webhookをruntimeへ接続。[plus-contract-binding.md](plus-contract-binding.md)。ローカル76 unit / 23 emulator / 66追加assertions / 8幅UI。実Stripe受入・未決定値・通知配信は未合格。元37/40/75項目の過去証拠を新SHAの合格に流用しない。


2026-12-01追記：[Place公開候補の条件検索](place-catalog-filter.md)を別差分で修正。未読ページも上限付きscanの対象とし、旧応答/通信失敗の誤表示を防止。77 unit / 24 emulator / 8幅UIと通常Nodeをローカル検証。21件の構造化公式情報・運営受入・実本番は別途必要。


2026-12-01追記：[mode別の購入承認・既存本番権利](billing-mode-approval.md)を追加。共通Price設定の衝突と、Productionのtestキー時の誤った権利/Portal参照を修正。77 unit/25 emulator/build/8幅UIをローカル検証。実設定/実Stripe/実認証/本番は未変更・未受入。
