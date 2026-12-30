// 実データ（src/data/mcu.json）のうち、仕様で決まっている点だけを守る。
// ARCHITECTURE §2・§3.4・§5。件数のように今後変わる値は固定しない。
import { describe, expect, it } from 'vitest';
import mcu from '../data/mcu.json';
import type { WatchedMap } from '../schema';
import { loadSeries } from './loadSeries';
import { routeProgress, seriesProgress } from './progress';

const { series, issues } = loadSeries({ './data/mcu.json': mcu });
const data = series[0]!;
const byId = new Map(data.works.map((w) => [w.id, w]));
const seeded: WatchedMap = Object.fromEntries(data.defaults.watched.map((id) => [id, { at: null }]));
const route = data.defaults.routes.find((r) => r.id === 'doomsday-prep')!;

describe('MCU の実データ', () => {
  it('スキーマとリンクの検査を通る', () => {
    expect(issues).toEqual([]);
  });

  it('初期の視聴済みは2本で、どちらも本編の映画', () => {
    expect(data.defaults.watched).toEqual(['iron-man', 'deadpool-and-wolverine']);
    for (const id of data.defaults.watched) {
      expect(byId.get(id)).toMatchObject({ type: 'movie', canon: 'main' });
    }
    expect(seriesProgress(data.works, seeded).done).toBe(2);
  });

  it('Doomsday予習の順番・任意・メモが仕様どおり', () => {
    expect(data.defaults.routes).toHaveLength(1);
    expect(route.name).toBe('Doomsday予習');
    expect(route.items.map((i) => [i.workId, i.optional ?? false, i.note ?? null])).toEqual([
      ['captain-america-the-first-avenger', false, null],
      ['avengers', false, null],
      ['captain-america-civil-war', false, null],
      ['avengers-infinity-war', false, null],
      ['avengers-endgame', false, 'Encore版で観る'],
      ['loki-s1', false, null],
      ['loki-s2', false, null],
      ['thunderbolts', true, null],
      ['fantastic-four-first-steps', false, null],
    ]);
  });

  it('Doomsday予習の分母は8で、初期状態では1本も済んでいない', () => {
    expect(routeProgress(route, data.works, seeded)).toEqual({ done: 0, total: 8 });
  });

  it('旧 Netflix ドラマと X-MEN は関連作で、X-MEN は時系列の末尾に置く', () => {
    const netflix = ['daredevil', 'jessica-jones', 'luke-cage', 'iron-fist', 'defenders', 'punisher'];
    const seasons = data.works.filter((w) =>
      netflix.some((name) => new RegExp(`^${name}-s\\d+$`).test(w.id)),
    );
    expect(seasons.length).toBeGreaterThan(0);
    for (const w of seasons) expect(w.canon, w.id).toBe('related');
    for (const id of ['x-men', 'x2']) {
      expect(byId.get(id)).toMatchObject({ canon: 'related', timeline: null });
    }
  });

  it('ABC のドラマは全シーズンが関連作で、時系列に並ぶ', () => {
    const seasons = { 'agent-carter': 2, 'agents-of-shield': 7, inhumans: 1 };
    for (const [name, count] of Object.entries(seasons)) {
      const works = data.works.filter((w) => new RegExp(`^${name}-s\\d+$`).test(w.id));
      expect(works.length, name).toBe(count);
      for (const w of works) {
        expect(w.canon, w.id).toBe('related');
        expect(w.timeline, w.id).not.toBeNull();
      }
    }
  });

  it('時間の外が舞台の作品に印がある (D-028)', () => {
    const outside = data.works.filter((w) => w.timeline?.outOfTime).map((w) => w.id);
    expect(outside).toEqual(['loki-s1', 'loki-s2']);
  });

  it('別の世界の関連作は、時系列に置かず末尾に並べる (D-023)', () => {
    const others = data.works.filter((w) => w.canon === 'related' && w.otherWorld);
    expect(others.length).toBe(39);
    for (const w of others) expect(w.timeline, w.id).toBeNull();
    for (const id of ['deadpool', 'deadpool-2', 'logan', 'blade', 'spider-man', 'venom']) {
      expect(byId.get(id)?.canon, id).toBe('related');
    }
  });

  it('全シーズンに出る人物は、人物の画面の本数から先を察せないようにそろえる (D-022)', () => {
    const seasons = data.works.filter((w) => /^agents-of-shield-s\d+$/.test(w.id));
    for (const w of seasons) {
      expect(w.characters, w.id).toEqual(
        expect.arrayContaining(['フィル・コールソン', 'メリンダ・メイ', 'レオ・フィッツ', 'ジェマ・シモンズ']),
      );
    }
  });
});
