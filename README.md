# series-tracker

MCU とスター・ウォーズの視聴状況と作品の位置づけがひと目でわかる個人用サイト

## 使い方
MCU とスター・ウォーズの作品データと、一覧・詳細・ルート・人物の画面ができている。視聴状態とルートはブラウザに保存される。

```bash
npm install
npm run dev
```

ほかに `npm test`（テスト）、`npm run validate`（作品データの検証）、`npm run build`（ビルド）がある。

視聴状態の保存先は、使っているブラウザの中だけ。ブラウザのデータを消すとなくなるので、ときどき設定からエクスポートしておく。別の端末へも、エクスポートしたファイルで移す。

公開先は https://benjamin-taro.github.io/series-tracker/ 。更新のしかたは `docs/DEPLOY.md` にある。

## 構成
- `src/data/` — シリーズごとの作品データ（JSON）。1ファイル足すとシリーズが増える
- `src/schema/` — データの形の定義と検証
- `src/lib/` — 並び替え、フィルタ、進捗計算、状態保存
- `src/components/` — 画面
- `docs/ARCHITECTURE.md` — 仕様

## 開発の進め方
Claude Code で開発する。ルールは `CLAUDE.md`、仕様は `docs/ARCHITECTURE.md`、進め方は `docs/DESIGN.md`、
決めたことは `docs/DECISIONS.md`、進み具合は `docs/PROGRESS.md`。
