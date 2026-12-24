# 公開の手順

GitHub Pages で公開する。`main` に push すると、データの検証、テスト、ビルドを通したものだけが公開される。設定は `.github/workflows/deploy.yml` にある。

リポジトリの作成と push は Yuki が行う。

## 公開する前に確かめること
無料プランで GitHub Pages を使うには、リポジトリを公開にする必要がある。公開すると、次のものが誰でも見られる。

- 作品データと、すべてのコードと文書。`docs/` には開発の記録と、Yuki が決めたことも書いてある
- 初期状態で視聴済みの2本（『アイアンマン』『デッドプール＆ウルヴァリン』）と、「Doomsday予習」のルート
- コミットの作者名（git に設定した名前）。メールアドレスは GitHub の非公開用のものになっている

画面で付けたチェック、ルートの編集、メモは公開されない。使っているブラウザの中だけに残る。

## 最初の公開
1. GitHub にリポジトリを作る。まだ push はしない。

   ```bash
   gh repo create series-tracker --public --source=. --remote=origin
   ```

2. push する。

   ```bash
   git push -u origin main
   ```

   `workflow` の権限がないと断られたら、次を実行してから push し直す。

   ```bash
   gh auth refresh -s workflow
   ```

3. GitHub のリポジトリで Settings → Pages を開き、Source を「GitHub Actions」にする。設定する前の push で動いた公開は失敗するが、問題ない。

4. 公開をもう一度動かす。

   ```bash
   gh workflow run deploy.yml
   ```

5. 2分ほど待ち、`https://<GitHub のユーザー名>.github.io/series-tracker/` を開く。進み具合は、リポジトリの Actions で見られる。

## 2回目から
`main` に push するだけでよい。検証かテストが失敗したときは公開されず、前の版が残る。

作品を足したときは、push の前に `src/test/publishedIds.json` にも `id` を足す。一度公開した `id` は変えない。視聴記録とつながらなくなるため。

## 端末のあいだで記録を移す
`localhost` で付けた記録は、公開したサイトには出ない。`localhost` の「設定」でエクスポートし、公開したサイトの「設定」でインポートする。スマホに移すときも同じようにする。インポートすると、移した先の記録はすべて置き換わる。

## 公開をやめる
リポジトリの Settings → General で、リポジトリを非公開にする。無料プランでは、公開したサイトも一緒に取り下げられる。

リポジトリは公開したまま、サイトだけをやめるときは、次の順に行う。

1. Actions でワークフロー「公開」を開き、「Disable workflow」を選ぶ
2. Settings → Pages で「Unpublish site」を選ぶ

1 を飛ばすと、次に `main` へ push したときにまた公開される。
