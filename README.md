# series-tracker

MCU とスター・ウォーズの視聴状況と作品の位置づけがひと目でわかる個人用サイト

## 使い方
開発中。MCU の作品データと、一覧・詳細の画面までできている。視聴状態の保存とルートの画面はまだない。

```bash
npm install
npm run dev
```

ほかに `npm test`（テスト）、`npm run validate`（作品データの検証）、`npm run build`（ビルド）がある。

視聴状態は、いまは再読み込みすると消える。保存ができたあとも、保存先はブラウザの中だけなので、別の端末へはエクスポートしたファイルで移す。

## 構成
- `src/data/` — シリーズごとの作品データ（JSON）。1ファイル足すとシリーズが増える
- `src/schema/` — データの形の定義と検証
- `src/lib/` — 並び替え、フィルタ、進捗計算、状態保存
- `src/components/` — 画面
- `docs/ARCHITECTURE.md` — 仕様

## 開発の進め方
Claude Code で開発する。ルールは `CLAUDE.md`、仕様は `docs/ARCHITECTURE.md`、進め方は `docs/DESIGN.md`、
決めたことは `docs/DECISIONS.md`、進み具合は `docs/PROGRESS.md`。
