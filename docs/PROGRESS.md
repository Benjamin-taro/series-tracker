# PROGRESS

## 現在の Phase
**Phase 4（未着手）。** Phase 3 は 2026-12-23 に終わり、Yuki の確認待ち。

## チェックリスト
完了条件の詳細は DESIGN.md §8。終わったら [x] にして、テスト件数と Yuki の確認の有無を書き足す。

- [x] Phase 1: 土台、スキーマ、検証スクリプト、並び替え・フィルタ・進捗計算（validate・test・build が通る）— テスト 71 件、Yuki 確認済み（2026-12-23）
- [x] Phase 2: MCU のデータ（全作品が validate を通り、出典がある）— 83 件、テスト 76 件、Yuki 確認済み（2026-12-23）
- [x] Phase 3: 一覧、詳細シート、進捗表示、並び替えとフィルタ（スマホ幅で操作できる）— テスト 116 件、Yuki の確認待ち
- [ ] Phase 4: 状態保存、エクスポートとインポート（再読み込みと書き出し・読み込みで状態が戻る）
- [ ] Phase 5: ルート（「Doomsday予習」の分母が 8、編集が保存される）
- [ ] Phase 6: MCU 版の通し確認（Yuki の OK が出る）
- [ ] Phase 7: スター・ウォーズのデータ（コードを変えずに動く）
- [ ] Phase 8: GitHub Pages の公開設定（リポジトリの作成と push は Yuki）

## 申し送り（最新が上）
- Phase 4: 状態の読み書きは `src/components/useTrackerState.ts` の1か所。初期化は `src/lib/state.ts` の `createInitialState` を、`seeded` を見る形に広げる
- Phase 4: 設定項目を増やすときは `.default()` を付ける
- Phase 5: 「一覧 / ルート」の切り替えは `App.tsx` の `SeriesView` の位置に足す
- Phase 8: 公開の手順に `npm run validate` を入れる
