import { describe, expect, it } from 'vitest';
import type { Route, WatchedMap } from '../schema';
import { sample } from '../test/sample';
import { boxProgress, groupProgress, routeProgress, seriesProgress } from './progress';

const watched: WatchedMap = {
  alpha: { at: null },
  'rel-mixed': { at: '2026-01-01' },
  removed: { at: null },
};

describe('進捗', () => {
  it('シリーズ全体は本編だけ（未公開も分母に入る）', () => {
    expect(seriesProgress(sample.works, watched)).toEqual({ done: 1, total: 4 });
  });

  it('グループ別はそのグループの本編だけ', () => {
    expect(groupProgress(sample.works, 'g1', watched)).toEqual({ done: 1, total: 2 });
    expect(groupProgress(sample.works, 'g2', watched)).toEqual({ done: 0, total: 2 });
    expect(groupProgress(sample.works, 'none', watched)).toEqual({ done: 0, total: 0 });
  });

  it('関連作の枠と非正史の枠', () => {
    expect(boxProgress(sample.works, 'related', watched)).toEqual({ done: 1, total: 2 });
    expect(boxProgress(sample.works, 'non_canon', watched)).toEqual({ done: 0, total: 1 });
  });

  it('ルートは任意を除く', () => {
    const route = sample.defaults.routes[0]!;
    expect(routeProgress(route, sample.works, watched)).toEqual({ done: 1, total: 2 });
  });

  it('9件中1件が任意なら分母は8', () => {
    const base = sample.works[0]!;
    const works = Array.from({ length: 9 }, (_, i) => ({ ...base, id: `w${i}` }));
    const route: Route = {
      id: 'prep',
      name: '予習',
      items: works.map((w, i) => ({ workId: w.id, ...(i === 7 ? { optional: true } : {}) })),
    };
    const seen: WatchedMap = { w0: { at: null }, w7: { at: null } };
    expect(routeProgress(route, works, seen)).toEqual({ done: 1, total: 8 });
  });

  it('データにない id は数えず、同じ作品は1件', () => {
    const route: Route = {
      id: 'r',
      name: 'r',
      items: [{ workId: 'alpha' }, { workId: 'alpha' }, { workId: 'removed' }],
    };
    expect(routeProgress(route, sample.works, watched)).toEqual({ done: 1, total: 1 });
  });
});
