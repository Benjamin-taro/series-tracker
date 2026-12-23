import { describe, expect, it } from 'vitest';
import { sample } from '../test/sample';
import { prerequisiteWorks, routesContaining } from './detail';
import {
  NO_FILTERS,
  activeFilterCount,
  availableCategories,
  countWorks,
} from './filter';
import { arrangeWorks } from './sort';
import { isConcealed } from './spoiler';

describe('isConcealed', () => {
  const watched = { a: { at: null } };

  it('隠す設定で未視聴のときだけ隠す', () => {
    expect(isConcealed(watched, 'b', true)).toBe(true);
    expect(isConcealed(watched, 'a', true)).toBe(false);
    expect(isConcealed(watched, 'b', false)).toBe(false);
  });
});

describe('詳細の情報', () => {
  it('前提作品をデータの順で返す', () => {
    const work = sample.works.find((w) => w.prerequisites.length > 0);
    if (!work) throw new Error('前提作品のある見本がない');
    expect(prerequisiteWorks(sample.works, work).map((w) => w.id)).toEqual(work.prerequisites);
  });

  it('作品が入っているルートを返す', () => {
    const routes = [
      { id: 'r1', name: 'R1', items: [{ workId: 'a', note: 'メモ' }] },
      { id: 'r2', name: 'R2', items: [{ workId: 'b' }] },
    ];
    expect(routesContaining(routes, 'a')).toEqual([
      { route: routes[0], item: routes[0]?.items[0] },
    ]);
    expect(routesContaining(routes, 'z')).toEqual([]);
  });
});

describe('フィルタの表示用の計算', () => {
  it('ある種別だけを決まった順で返す', () => {
    expect(availableCategories([])).toEqual([]);
    const movie = sample.works[0];
    if (!movie) throw new Error('見本がない');
    expect(
      availableCategories([
        { ...movie, type: 'special' },
        { ...movie, type: 'animated_movie' },
        { ...movie, type: 'animated_series' },
      ]),
    ).toEqual(['animation', 'special']);
  });

  it('効いているフィルタを数える', () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ ...NO_FILTERS, unwatchedOnly: true, types: ['movie', 'live'] }),
    ).toBe(3);
  });

  it('区切りをまたいで作品を数える', () => {
    expect(countWorks(arrangeWorks(sample, 'group'))).toBe(sample.works.length);
    expect(countWorks([])).toBe(0);
  });
});
