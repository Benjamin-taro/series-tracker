// 画面の規則のうち、出力する HTML で確かめられるもの（ARCHITECTURE §4、D-010）。
// サーバー描画の文字列を調べるので、属性（aria-label、title など）への漏れも見つかる。
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Series, Work } from '../schema';
import { sample } from '../test/sample';
import { createTrackerStore } from '../lib/store';
import { CharacterView } from './CharacterView';
import { DetailSheet, SpoilerFields } from './DetailSheet';
import { RouteView } from './RouteView';
import { WorkList } from './WorkList';
import { LangContext } from './useLang';
import type { RowContext } from './WorkRow';

// 「別の世界」は、印の文と畳んだ所の説明のどちらからも漏らさない
const SECRETS = ['秘密の位置付け', '秘密の人物', '秘密の年代', '秘密の補足', '秘密の関係', '別の世界'];

/** 予告編でわからない出演。畳みを開いても、観るまで出さない */
const SURPRISE = '伏せた出演者';

const base = sample.works[0]!;
const secret: Work = {
  ...base,
  id: 'secret',
  titleJa: '伏せる作品',
  titleOriginal: 'Secret Work',
  releaseDate: '2026-12-23',
  positioning: SECRETS[0]!,
  characters: [SECRETS[1]!],
  surpriseCharacters: [SURPRISE],
  timeline: { order: 1, label: SECRETS[2]!, note: SECRETS[3]! },
  relatedNote: SECRETS[4]!,
  prerequisites: [base.id],
  otherWorld: true,
};
const series: Series = {
  ...sample,
  works: [base, secret],
  people: {
    秘密の人物: {
      en: 'Secret Person',
      aka: [{ kind: 'real', ja: '伏せた本名', en: 'Hidden Name', after: 'secret' }],
    },
  },
};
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
  it('英語の題名を添え、前提作品にも出す', () => {
    expect(list(context())).toContain('>Secret Work<');
    expect(sheet(context())).toContain(`>${base.titleOriginal}<`);
  });

  it('未視聴では作中の年代も他の秘密も出さない', () => {
    const html = list(context());
    for (const text of SECRETS) expect(html).not.toContain(text);
  });

  it('視聴済みか、ネタバレ設定を切ると作中の年代を出す', () => {
    expect(list(context({ watched }))).toContain('秘密の年代');
    expect(list(context({ hideSpoilers: false }))).toContain('秘密の年代');
  });

  it('別の世界の印は、作中の年代と同じ条件で出す', () => {
    expect(list(context({ watched }))).toContain('別の世界が舞台');
    expect(list(context({ hideSpoilers: false }))).toContain('別の世界が舞台');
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
      for (const text of [...SECRETS, SURPRISE]) expect(html).toContain(text);
      expect(html).not.toContain('位置付けなどを開く');
    }
  });

  it('未視聴のまま畳みを開いても、予告編でわからない出演は出さない', () => {
    const opened = (row: RowContext) =>
      renderToStaticMarkup(createElement(SpoilerFields, { series, work: secret, row }));
    expect(sheet(context())).not.toContain(SURPRISE);
    expect(opened(context())).toContain('秘密の人物');
    expect(opened(context())).not.toContain(SURPRISE);
    expect(opened(context({ watched }))).toContain(SURPRISE);
  });

  it('登場人物は12人まで出し、伏せた出演は残りの人数にも入れない', () => {
    const opened = (count: number, row: RowContext) => {
      const cast = Array.from({ length: count }, (_, i) => `人物${i + 1}番`);
      const work = { ...secret, characters: cast };
      return renderToStaticMarkup(createElement(SpoilerFields, { series, work, row }));
    };
    expect(opened(12, context())).toContain('人物12番');
    expect(opened(12, context())).not.toContain('人を表示');
    expect(opened(12, context({ watched }))).toContain('ほか1人を表示');
    expect(opened(13, context())).toContain('ほか1人を表示');
    expect(opened(13, context())).not.toContain('人物13番');
  });

  it('英語名を添え、本名は after の作品を観るまで出さない', () => {
    const opened = (row: RowContext) =>
      renderToStaticMarkup(createElement(SpoilerFields, { series, work: secret, row }));
    expect(opened(context())).toContain('Secret Person');
    for (const text of ['伏せた本名', 'Hidden Name']) {
      expect(opened(context())).not.toContain(text);
      expect(opened(context({ watched }))).toContain(text);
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

describe('時系列順の行 (D-028)', () => {
  const timeline = (row: RowContext, kind: 'timeline' | 'main' = 'timeline') =>
    renderToStaticMarkup(
      createElement(WorkList, { sections: [{ kind, works: [secret] }], allWorks: series.works, ...row }),
    );

  it('時系列と公開順の番号は、時系列順でだけ出す', () => {
    // secret は時系列では1番目、公開順では2番目
    const later = { ...base, timeline: { order: 99, label: 'x' } };
    const html = renderToStaticMarkup(
      createElement(WorkList, {
        sections: [{ kind: 'timeline', works: [secret] }],
        allWorks: [later, secret],
        ...context(),
      }),
    );
    expect(html).toMatch(/>1<span class="sr-only">番目/);
    expect(html).toContain('公開順では2番目');
    expect(html).toContain('2件の中で');
    // 線の見方の「別の世界」は、どの作品のことかを書かないので除く
    const rows = html.replace(/<ul aria-label="線の見方"[\s\S]*?<\/ul>/, '');
    expect(rows).not.toBe(html);
    for (const text of SECRETS) expect(rows).not.toContain(text);
    expect(timeline(context(), 'main')).not.toContain('公開順では');
    expect(timeline(context({ watched }), 'main')).not.toContain('data-lane');
  });

  it('路線図の別の線は、観るまで作品を置かない', () => {
    for (const text of ['data-lane="other"', 'data-fork']) {
      expect(timeline(context())).not.toContain(text);
    }
    expect(timeline(context())).toContain('data-lane="main"');
    expect(timeline(context())).toContain('どれも本編の線に置いています');
    expect(timeline(context({ watched }))).toContain('data-lane="other"');
    const all = timeline(context({ hideSpoilers: false }));
    expect(all).toContain('data-fork');
    expect(all).not.toContain('どれも本編の線に');
  });

  it('観ても、押せる範囲の幅は変わらない', () => {
    const width = (html: string) => /<button[^>]*style="(width:[^"]*)"/.exec(html)?.[1];
    expect(width(timeline(context()))).toBe('width:72px');
    expect(width(timeline(context({ watched })))).toBe('width:72px');
  });
});

describe('英語を大きく出す設定 (D-027)', () => {
  const inEnglish = (node: ReactNode) =>
    renderToStaticMarkup(createElement(LangContext, { value: 'en' }, node));

  it('題名は英語が先で、読み上げの名前もそろえる', () => {
    const html = inEnglish(
      createElement(WorkList, {
        sections: [{ kind: 'main', works: [secret] }],
        allWorks: series.works,
        ...context(),
      }),
    );
    expect(html).toContain('視聴済み: Secret Work');
    expect(html).toContain('>Secret Work<');
    expect(html.indexOf('>Secret Work<')).toBeLessThan(html.indexOf('>伏せる作品<'));
    expect(html).toContain('>伏せる作品<');
  });

  it('人物名も英語が先で、本名は after の作品を観るまで出さない', () => {
    const opened = (row: RowContext) =>
      inEnglish(createElement(SpoilerFields, { series, work: secret, row }));
    const html = opened(context());
    expect(html).toContain('>Secret Person<');
    expect(html.indexOf('>Secret Person<')).toBeLessThan(html.indexOf('>秘密の人物<'));
    expect(html).not.toContain('Hidden Name');
    expect(html).not.toContain('伏せた本名');
    const after = opened(context({ watched }));
    expect(after.indexOf('>Hidden Name<')).toBeLessThan(after.indexOf('>伏せた本名<'));
    expect(after).toContain('>Hidden Name<');
  });
});

describe('人物の一覧', () => {
  const people: Series = {
    ...series,
    aliases: [{ names: ['架空の甲', '架空の乙'], after: 'secret' }],
    works: [
      { ...base, characters: ['架空の甲'] },
      { ...secret, characters: ['架空の乙', '架空の丙'] },
    ],
  };
  const view = (row: RowContext) =>
    renderToStaticMarkup(createElement(CharacterView, { series: people, generation: 0, row }));

  it('視聴済みがなければ案内だけを出す', () => {
    const html = view(context());
    expect(html).toContain('作品をチェックすると');
    expect(html).not.toContain('架空の');
  });

  it('未視聴の作品だけの人物と、つながりは出さない', () => {
    const html = view(context({ watched: { [base.id]: { at: null } } }));
    expect(html).toContain('その作品を観てから数えます');
    expect(html).toContain('出演作が1本の人物（1人）');
    expect(html).not.toContain('架空の乙');
    expect(html).not.toContain('架空の丙');
  });

  it('英語名を添え、本名は after の作品を観てから出す', () => {
    const named: Series = {
      ...people,
      works: people.works.map((w) => ({ ...w, characters: ['秘密の人物'] })),
    };
    const html = (row: RowContext) =>
      renderToStaticMarkup(createElement(CharacterView, { series: named, generation: 0, row }));
    const before = { [base.id]: { at: null } };
    expect(html(context({ watched: before }))).toContain('Secret Person');
    expect(html(context({ watched: before }))).not.toContain('伏せた本名');
    expect(html(context({ watched: { ...before, ...watched } }))).toContain('伏せた本名');
  });

  it('設定を切ると全員をまとめて出し、出演作1本の人物は畳む', () => {
    const html = view(context({ hideSpoilers: false }));
    expect(html).toContain('架空の甲');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('架空の乙');
    expect(html).not.toContain('架空の丙');
  });
});
