import { describe, expect, it } from 'vitest';
import valid from '../test/fixtures/valid/sample.json';
import { ids, sample } from '../test/sample';
import { filterSections, NO_FILTERS } from './filter';
import { loadSeries } from './loadSeries';
import { boxProgress, groupProgress, routeProgress, seriesProgress } from './progress';
import { arrangeWorks, sortByRelease, sortByTimeline } from './sort';

const base = sample.works[0]!;

describe('並び替えの境界', () => {
  it('公開日が同じ作品はデータに書いた順', () => {
    const works = ['b', 'a', 'c'].map((id) => ({ ...base, id }));
    expect(ids(sortByRelease(works))).toEqual(['b', 'a', 'c']);
  });

  it('timeline.order が同じなら公開順、null どうしも公開順', () => {
    const at = { order: 10, label: 'x' };
    const works = [
      { ...base, id: 'null-late', releaseDate: '2003-01-01', timeline: null },
      { ...base, id: 'late', releaseDate: '2002-01-01', timeline: at },
      { ...base, id: 'null-early', releaseDate: '2000-01-01', timeline: null },
      { ...base, id: 'early', releaseDate: '2001-01-01', timeline: at },
    ];
    expect(ids(sortByTimeline(works))).toEqual(['early', 'late', 'null-early', 'null-late']);
  });
});

describe('フィルタと区切りの組み合わせ', () => {
  const context = { watched: { alpha: { at: null } }, routes: sample.defaults.routes };

  it('時系列順で絞っても順序を保つ', () => {
    const sections = filterSections(
      arrangeWorks(sample, 'timeline'),
      { ...NO_FILTERS, unwatchedOnly: true, routeOnly: true },
      context,
    );
    expect(sections.map((s) => ids(s.works))).toEqual([['bravo', 'charlie']]);
  });

  it('1件も残らなければ区切りもない', () => {
    const filters = { ...NO_FILTERS, mainOnly: true, types: ['animation' as const] };
    expect(filterSections(arrangeWorks(sample, 'release'), filters, context)).toEqual([]);
  });
});

describe('進捗の空と境界', () => {
  it('作品がなければ 0 / 0', () => {
    const zero = { done: 0, total: 0 };
    expect(seriesProgress([], {})).toEqual(zero);
    expect(groupProgress([], 'g1', {})).toEqual(zero);
    expect(boxProgress([], 'related', {})).toEqual(zero);
  });

  it('空のルートと、全部任意のルートは 0 / 0', () => {
    const route = { id: 'r', name: 'r', items: [] };
    expect(routeProgress(route, sample.works, {})).toEqual({ done: 0, total: 0 });
    const optional = { ...route, items: [{ workId: 'alpha', optional: true }] };
    expect(routeProgress(optional, sample.works, { alpha: { at: null } })).toEqual({
      done: 0,
      total: 0,
    });
  });

  it('ルートの分母には関連作も入る', () => {
    const route = { id: 'r', name: 'r', items: [{ workId: 'rel-mixed' }, { workId: 'extra' }] };
    expect(routeProgress(route, sample.works, {})).toEqual({ done: 0, total: 2 });
  });
});

describe('読み込みと検査の失敗時', () => {
  it('壊れたファイルがあっても、正しいシリーズは読み込む', () => {
    const result = loadSeries({
      './data/a.json': { ...valid, id: 'broken-one', schemaVersion: 2 },
      './data/b.json': valid,
    });
    expect(result.series.map((s) => s.id)).toEqual(['sample']);
    expect(result.issues.map((i) => [i.file, i.path])).toEqual([['a.json', 'schemaVersion']]);
  });

  it('リンク切れは、それぞれ単独でも見つける', () => {
    const check = (edit: (data: typeof valid) => void) => {
      const data = structuredClone(valid);
      edit(data);
      return loadSeries({ 'x.json': data }).issues.map((i) => i.path);
    };
    expect(check((d) => (d.defaults.watched[0] = 'ghost'))).toEqual(['defaults.watched[0]']);
    expect(check((d) => (d.defaults.routes[0]!.items[2]!.workId = 'ghost'))).toEqual([
      'defaults.routes[0].items[2].workId',
    ]);
    expect(check((d) => (d.works[2]!.prerequisites = ['alpha', 'ghost']))).toEqual([
      'works[2].prerequisites[1]',
    ]);
  });
});
