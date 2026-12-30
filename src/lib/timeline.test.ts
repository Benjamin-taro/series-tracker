import { describe, expect, it } from 'vitest';
import { sample } from '../test/sample';
import type { Work } from '../schema';
import { branchesOff, timelinePlaces } from './timeline';

const base = sample.works[0]!;
const at = (order: number, over: Partial<NonNullable<Work['timeline']>> = {}) => ({
  order,
  label: 'x',
  note: null,
  outOfTime: false,
  ...over,
});
const work = (id: string, releaseDate: string, timeline: Work['timeline']): Work => ({
  ...base,
  id,
  releaseDate,
  timeline,
  otherWorld: false,
});

describe('時系列順の見せ方 (D-028)', () => {
  it('時系列と公開順の番号を、timeline のある作品だけで数える', () => {
    const places = timelinePlaces([
      work('a', '2001-01-01', at(30)),
      work('none', '2002-01-01', null),
      work('b', '2003-01-01', at(10)),
      work('c', '2004-01-01', at(20)),
    ]);
    expect([...places]).toEqual([
      ['b', { timeline: 1, release: 2 }],
      ['c', { timeline: 2, release: 3 }],
      ['a', { timeline: 3, release: 1 }],
    ]);
  });

  it('別の世界と時間の外の作品は、観てから線から外す', () => {
    const other = { ...work('o', '2001-01-01', null), otherWorld: true };
    const outside = work('t', '2001-01-01', at(10, { outOfTime: true }));
    const plain = work('p', '2001-01-01', at(10));
    const watched = Object.fromEntries(['o', 't', 'p'].map((id) => [id, { at: null }]));
    const branches = (map: typeof watched, hideSpoilers: boolean) =>
      [other, outside, plain].map((w) => branchesOff(w, { watched: map, hideSpoilers }));
    expect(branches({}, true)).toEqual([false, false, false]);
    expect(branches(watched, true)).toEqual([true, true, false]);
    expect(branches({}, false)).toEqual([true, true, false]);
  });
});
