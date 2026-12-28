import { describe, expect, it } from 'vitest';
import broken from '../test/fixtures/broken/sample.json';
import valid from '../test/fixtures/valid/sample.json';
import { checkSeries } from './integrity';
import { loadSeries } from './loadSeries';

const paths = (data: unknown) =>
  checkSeries([{ file: 'a.json', data }]).issues.map((i) => i.path);

describe('整合検査', () => {
  it('正しいデータは問題なし', () => {
    const result = checkSeries([{ file: 'sample.json', data: valid }]);
    expect(result.issues).toEqual([]);
    expect(result.series).toHaveLength(1);
  });

  it('スキーマ違反、重複、リンク切れを全部まとめて返す', () => {
    const found = paths(broken);
    for (const path of [
      'works[1].id',
      'works[2].group',
      'works[2].prerequisites[0]',
      'works[3].releaseDate',
      'groups[1].parent',
      'defaults.watched[0]',
      'defaults.routes[0].items[0].workId',
    ]) {
      expect(found).toContain(path);
    }
    expect(checkSeries([{ file: 'a.json', data: broken }]).series).toEqual([]);
  });

  it('1つのルートに同じ作品が2回ある', () => {
    const data = structuredClone(valid);
    const items = data.defaults.routes[0]!.items;
    items.push(items[0]!);
    expect(paths(data)).toEqual([`defaults.routes[0].items[${items.length - 1}].workId`]);
  });

  it('グループ・親・ルートの id の重複', () => {
    const data = structuredClone(valid);
    data.groups.push(data.groups[0]!);
    data.parents.push(data.parents[0]!);
    data.defaults.routes.push(data.defaults.routes[0]!);
    expect(paths(data)).toEqual(['groups[2].id', 'parents[1].id', 'defaults.routes[1].id']);
  });

  it('シリーズ id の重複は2つ目のファイルで報告する', () => {
    const result = checkSeries([
      { file: 'a.json', data: valid },
      { file: 'b.json', data: valid },
    ]);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ file: 'b.json', path: 'id' });
    expect(result.series).toHaveLength(1);
  });

  it('aliases の名前と作品の間違いを報告する', () => {
    const [first, ...rest] = valid.works;
    const data = {
      ...valid,
      works: [{ ...first, characters: ['甲', '乙', '丙'] }, ...rest],
      aliases: [
        { names: ['甲', '乙', '甲'], after: 'alpha' },
        { names: ['乙', '丁'], after: 'nothing' },
      ],
    };
    const { issues, series } = checkSeries([{ file: 'a.json', data }]);
    expect(series).toEqual([]);
    expect(issues.map((i) => [i.path, i.message])).toEqual([
      ['aliases[0].names[2]', '人物 "甲" が2回ある'],
      ['aliases[1].names[0]', '人物 "乙" は aliases[0] にもある'],
      ['aliases[1].names[1]', '人物 "丁" がどの作品の characters にもない'],
      ['aliases[1].after', '作品 "nothing" が見つからない'],
    ]);
  });

  it('同じ作品に同じ人物が2回あれば報告する。伏せる出演との重なりも見る', () => {
    const [first, ...rest] = valid.works;
    const data = {
      ...valid,
      works: [{ ...first, characters: ['甲', '甲'], surpriseCharacters: ['乙', '甲'] }, ...rest],
      aliases: [{ names: ['甲', '乙'], after: null }],
    };
    const { issues } = checkSeries([{ file: 'a.json', data }]);
    expect(issues.map((i) => [i.path, i.message])).toEqual([
      ['works[0].characters[1]', '人物 "甲" が2回ある'],
      ['works[0].surpriseCharacters[1]', '人物 "甲" が2回ある'],
    ]);
  });

  it('people の名前と作品の間違いを報告する', () => {
    const [first, ...rest] = valid.works;
    const aka = (ja: string, after: string) => [{ kind: 'real', ja, en: 'x', after }];
    const data = {
      ...valid,
      works: [{ ...first, characters: ['甲', '乙'] }, ...rest],
      people: {
        甲: { en: 'A', aka: aka('甲', 'alpha') },
        乙: { en: 'B', aka: aka('乙野', 'nothing') },
        丁: { en: 'D' },
      },
    };
    const { issues } = checkSeries([{ file: 'a.json', data }]);
    expect(issues.map((i) => i.path)).toEqual([
      'people["甲"].aka[0].ja',
      'people["乙"].aka[0].after',
      'people["丁"]',
    ]);
  });

  it('aliases と otherWorld は省略でき、names は2つ以上', () => {
    const result = checkSeries([{ file: 'a.json', data: valid }]);
    expect(result.series[0]?.aliases).toEqual([]);
    expect(result.series[0]?.works[0]?.otherWorld).toBe(false);
    const [first, ...rest] = valid.works;
    const data = {
      ...valid,
      works: [{ ...first, characters: ['甲'] }, ...rest],
      aliases: [{ names: ['甲'], after: null }],
    };
    expect(checkSeries([{ file: 'a.json', data }]).issues).toEqual([
      { file: 'a.json', path: 'aliases[0].names', message: 'names は2つ以上書く' },
    ]);
  });

  it('つづりを間違えた項目を見つける', () => {
    const data = { ...valid, timeLineLabel: 'x' };
    expect(checkSeries([{ file: 'a.json', data }]).issues).toHaveLength(1);
  });

  it('形がまったく違っても落ちない', () => {
    for (const data of [null, [], 'x', 1, { works: 'x', defaults: null }]) {
      expect(paths(data).length).toBeGreaterThan(0);
    }
  });

  it('loadSeries はパスからファイル名を取る', () => {
    const result = loadSeries({ './data/bad.json': {} });
    expect(result.issues[0]?.file).toBe('bad.json');
  });
});
