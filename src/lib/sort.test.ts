import { describe, expect, it } from 'vitest';
import { ids, sample } from '../test/sample';
import { arrangeWorks, sortByRelease, sortByTimeline } from './sort';

const shape = (sortKey: Parameters<typeof arrangeWorks>[1], series = sample) =>
  arrangeWorks(series, sortKey).map((s) => [
    s.kind === 'group' ? s.group.id : s.kind,
    ids(s.works),
  ]);

describe('並び替え', () => {
  it('公開順は本編のあとに関連作と非正史の枠を置く', () => {
    expect(shape('release')).toEqual([
      ['main', ['alpha', 'bravo', 'charlie', 'delta']],
      ['related', ['rel-other', 'rel-mixed']],
      ['non_canon', ['extra']],
    ]);
  });

  it('時系列順は関連作を混ぜ、timeline が null の作品を末尾に公開順で置く', () => {
    expect(shape('timeline')).toEqual([
      ['timeline', ['bravo', 'rel-mixed', 'alpha', 'charlie', 'delta', 'rel-other', 'extra']],
    ]);
  });

  it('グループ別は groups の順で、親を持ち、別枠は末尾', () => {
    expect(shape('group')).toEqual([
      ['g1', ['alpha', 'bravo']],
      ['g2', ['charlie', 'delta']],
      ['related', ['rel-other', 'rel-mixed']],
      ['non_canon', ['extra']],
    ]);
    const first = arrangeWorks(sample, 'group')[0];
    expect(first?.kind === 'group' && first.parent?.label).toBe('第1部');
  });

  it('親のないシリーズでも動く', () => {
    const flat = {
      ...sample,
      parents: [],
      groups: sample.groups.map(({ id, label }) => ({ id, label })),
    };
    const first = arrangeWorks(flat, 'group')[0];
    expect(first?.kind === 'group' && first.parent).toBeNull();
  });

  it('group のない本編は消さずにまとめる', () => {
    const series = {
      ...sample,
      works: sample.works.map((w) => (w.id === 'bravo' ? { ...w, group: null } : w)),
    };
    expect(shape('group', series)).toContainEqual(['ungrouped', ['bravo']]);
  });

  it('作品がなければ区切りもない', () => {
    expect(arrangeWorks({ ...sample, works: [] }, 'release')).toEqual([]);
  });

  it('元の配列を書き換えない', () => {
    const before = ids(sample.works);
    sortByRelease(sample.works);
    sortByTimeline(sample.works);
    expect(ids(sample.works)).toEqual(before);
  });
});
