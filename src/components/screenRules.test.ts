// 画面の規則のうち、出力する HTML で確かめられるもの（ARCHITECTURE §4、D-010）。
// サーバー描画の文字列を調べるので、属性（aria-label、title など）への漏れも見つかる。
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Series, Work } from '../schema';
import { sample } from '../test/sample';
import { createTrackerStore } from '../lib/store';
import { DetailSheet } from './DetailSheet';
import { RouteView } from './RouteView';
import { WorkList } from './WorkList';
import type { RowContext } from './WorkRow';

const SECRETS = ['秘密の位置付け', '秘密の人物', '秘密の年代', '秘密の補足', '秘密の関係'];

const base = sample.works[0]!;
const secret: Work = {
  ...base,
  id: 'secret',
  titleJa: '伏せる作品',
  releaseDate: '2026-12-23',
  positioning: SECRETS[0]!,
  characters: [SECRETS[1]!],
  timeline: { order: 1, label: SECRETS[2]!, note: SECRETS[3]! },
  relatedNote: SECRETS[4]!,
  prerequisites: [base.id],
};
const series: Series = { ...sample, works: [base, secret] };
const routes = [
  { id: 'r', name: '見本ルート', items: [{ workId: 'secret', note: '見本メモ', optional: true }] },
];

const context = (over: Partial<RowContext> = {}): RowContext => ({
  seriesId: series.id,
  watched: {},
  hideSpoilers: true,
  today: '2026-12-23',
  onToggle: () => {},
  onOpen: () => {},
  ...over,
});

const list = (row: RowContext) =>
  renderToStaticMarkup(
    createElement(WorkList, {
      sections: [{ kind: 'main', works: [secret] }],
      allWorks: series.works,
      ...row,
    }),
  );

const sheet = (row: RowContext) =>
  renderToStaticMarkup(
    createElement(DetailSheet, { series, work: secret, routes, row, onClose: () => {} }),
  );

const watched = { secret: { at: null } };

describe('一覧の行', () => {
  it('未視聴では作中の年代も他の秘密も出さない', () => {
    const html = list(context());
    for (const text of SECRETS) expect(html).not.toContain(text);
  });

  it('視聴済みか、ネタバレ設定を切ると作中の年代を出す', () => {
    expect(list(context({ watched }))).toContain('秘密の年代');
    expect(list(context({ hideSpoilers: false }))).toContain('秘密の年代');
  });

  it('公開日当日には「公開前」を出さず、前日には出す', () => {
    expect(list(context())).not.toContain('公開前');
    expect(list(context({ today: '2026-12-22' }))).toContain('公開前');
  });
});

describe('詳細シート', () => {
  it('未視聴では畳み、属性を含めて中身を出さない', () => {
    const html = sheet(context());
    for (const text of SECRETS) expect(html).not.toContain(text);
    expect(html).toContain('位置付けなどを開く');
    // 畳んでいても、前提作品とルートの情報は出る
    for (const text of [base.titleJa, '未視聴', '見本ルート', '見本メモ', '（任意）']) {
      expect(html).toContain(text);
    }
  });

  it('視聴済みか、ネタバレ設定を切ると開いて出す', () => {
    for (const row of [context({ watched }), context({ hideSpoilers: false })]) {
      const html = sheet(row);
      for (const text of SECRETS) expect(html).toContain(text);
      expect(html).not.toContain('位置付けなどを開く');
    }
  });
});

describe('グループの見出し', () => {
  it('絞り込んだ後でも、進捗は全作品から出す', () => {
    const group = sample.groups[0]!;
    const inGroup = sample.works.filter((w) => w.group === group.id && w.canon === 'main');
    const html = renderToStaticMarkup(
      createElement(WorkList, {
        sections: [{ kind: 'group', group, parent: null, works: inGroup.slice(1) }],
        allWorks: sample.works,
        ...context({ watched: { [inGroup[0]!.id]: { at: null } } }),
      }),
    );
    expect(html).toContain(`1 / ${inGroup.length}`);
  });
});

describe('ルートの表示', () => {
  const store = createTrackerStore({ storage: null, series: [series], getToday: () => '' });
  const view = (row: RowContext, shown = routes) =>
    renderToStaticMarkup(
      createElement(RouteView, {
        series,
        routes: shown,
        selectedId: null,
        onSelect: () => {},
        store,
        row,
      }),
    );

  it('未視聴の情報は一覧と同じように伏せ、編集の部品は出さない', () => {
    const html = view(context());
    for (const text of SECRETS) expect(html).not.toContain(text);
    for (const text of ['見本ルート', '見本メモ', '任意', '編集']) expect(html).toContain(text);
    for (const text of ['外す', '上へ移動', '作品を追加', '新しいルートの名前']) {
      expect(html).not.toContain(text);
    }
    expect(view(context({ watched }))).toContain('秘密の年代');
  });

  it('作品のないルートと、ルートのないシリーズ', () => {
    expect(view(context(), [{ id: 'r', name: '空', items: [] }])).toContain('まだ作品がありません');
    expect(view(context(), [])).toContain('まだルートがありません');
  });
});

describe('ルートの表示の文字と欠けた作品', () => {
  const store = createTrackerStore({ storage: null, series: [series], getToday: () => '' });
  const html = renderToStaticMarkup(
    createElement(RouteView, {
      series,
      routes: [
        {
          id: 'r',
          name: '<img src=x>&"',
          items: [
            { workId: 'gone', note: '消えた作品のメモ' },
            { workId: 'secret', note: '<script>1</script>' },
          ],
        },
      ],
      selectedId: 'ないルート',
      onSelect: () => {},
      store,
      row: context(),
    }),
  );

  it('名前とメモの HTML のような文字は、そのまま文字として出す', () => {
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('&lt;script&gt;');
  });

  it('データにない作品は飛ばし、番号と分母に入れない', () => {
    expect(html).not.toContain('消えた作品のメモ');
    expect(html).toContain('1<span class="sr-only">番目</span>');
    expect(html).not.toContain('2<span class="sr-only">番目</span>');
    expect(html).toContain('aria-valuetext="1件中0件"');
  });
});
