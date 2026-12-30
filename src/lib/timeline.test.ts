import { describe, expect, it } from 'vitest';
import { sample } from '../test/sample';
import type { Work } from '../schema';
import { laneOf, lanesOf, timelinePlaces, trackRows } from './timeline';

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

  const m = (id: string) => work(id, '2001-01-01', at(10));
  const outside = (id: string) => work(id, '2001-01-01', at(10, { outOfTime: true }));
  const other = (id: string, timeline: Work['timeline'] = at(10)) => ({
    ...work(id, '2001-01-01', timeline),
    otherWorld: true,
  });
  const all = { watched: {}, hideSpoilers: false };

  it('観るまで本編の線に置き、線の数は記録に関係なく決める', () => {
    const works = [m('p'), outside('t'), other('o')];
    const watched = { t: { at: null }, o: { at: null } };
    const lanes = (view: Parameters<typeof laneOf>[1]) => works.map((w) => laneOf(w, view));
    expect(lanes({ watched: {}, hideSpoilers: true })).toEqual(['main', 'main', 'main']);
    expect(lanes({ watched, hideSpoilers: true })).toEqual(['main', 'outside', 'other']);
    expect(lanes(all)).toEqual(['main', 'outside', 'other']);
    expect(lanesOf(works)).toEqual(['main', 'outside', 'other']);
    expect(lanesOf([m('p')])).toEqual(['main']);
  });

  it('線は最初の作品から最後の作品まで通し、続きの作品には枝を出さない', () => {
    const rows = trackRows([m('a'), outside('b'), m('c'), outside('d'), outside('e'), m('f')], all);
    const drawn = rows.map(({ segments }) =>
      segments
        .filter(({ lane }) => lane === 'outside')
        .map(({ top, bottom }) => [top, bottom])
        .flat(),
    );
    expect(drawn).toEqual([[], [false, true], [true, true], [true, true], [true, false], []]);
    expect(rows.map((r) => r.fork)).toEqual([false, true, false, true, false, false]);
    expect(rows.at(-1)?.segments).toEqual([{ lane: 'main', top: true, bottom: false }]);
  });

  it('ネタバレを隠すとき、線の形からも未視聴の作品の線を漏らさない', () => {
    const works = [m('a'), other('x'), other('y'), outside('t'), other('z'), other('n', null)];
    const hidden = trackRows(works, { watched: {}, hideSpoilers: true });
    expect(hidden.map((r) => r.lane)).toEqual(works.map(() => 'main'));
    expect(hidden.some((r) => r.fork)).toBe(false);
    expect(hidden.flatMap((r) => r.segments).every((s) => s.lane === 'main')).toBe(true);
    expect(hidden.at(-1)?.segments).toEqual([]);

    const watched = { x: { at: null }, z: { at: null } };
    const rows = trackRows(works, { watched, hideSpoilers: true });
    expect(rows.map((r) => r.lane)).toEqual(['main', 'other', 'main', 'main', 'other', 'main']);
    expect(rows.map((r) => r.fork)).toEqual([false, true, false, false, true, false]);
    // 間の未視聴の2件は、どちらも線が通り過ぎるだけで見分けがつかない
    expect(rows[2]).toEqual(rows[3]);
  });

  it('時系列に置けない作品には、本編の線も枝も引かない', () => {
    const rows = trackRows([m('a'), other('x', null), other('y', null)], all);
    expect(rows[1]).toEqual({
      lane: 'other',
      segments: [{ lane: 'other', top: false, bottom: true }],
      fork: false,
    });
  });
});
