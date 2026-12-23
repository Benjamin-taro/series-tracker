---
description: 現在の Phase を最後まで進め、報告を書いて止まる
argument-hint: "[Phase 番号]"
---
`CLAUDE.md`、`docs/DESIGN.md`、`docs/PROGRESS.md` を読み、オーケストレーターとして Phase を 1 つ進める。

- 引数 `$ARGUMENTS` があればその Phase、なければ PROGRESS.md の「現在の Phase」を対象にする
- 前の Phase の報告に Yuki の確認待ちが残っていれば、先にそれを聞く
- Phase の中は止まらない。作業を分け、実装担当のサブエージェントに渡す
  （互いに触るファイルが重ならない作業は、同じメッセージで並列に起動する）
- 実装が終わったら tester、続けて reviewer に通す。差し戻しは実装担当に戻す
- 終わったら CLAUDE.md の「進め方」の通り、報告を書き、PROGRESS.md を更新し、コミットして、**止まって報告する**。
  画面や動くものがあれば、CLAUDE.md の「作業のあとの確認」の手順（起動コマンド、開くリンク、見てほしい操作）を付けて「これで OK ですか？」と聞く
