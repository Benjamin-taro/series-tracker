import { describe, expect, it } from 'vitest';
import valid from '../test/fixtures/valid/sample.json';
import { loadSeries } from './loadSeries';

type Json = Record<string, unknown>;

/** 1作品目（alpha, movie, main）を書き換えて検査する */
function check(patch: Json) {
  const data = structuredClone(valid);
  Object.assign(data.works[0]!, patch);
  const { issues, series } = loadSeries({ 'x.json': data });
  expect(series).toHaveLength(issues.length === 0 ? 1 : 0);
  return issues.map(({ path, message }) => `${path}: ${message}`);
}

describe('書き間違いの検査 (DESIGN §5)', () => {
  it('本編の group が null', () => {
    expect(check({ group: null })).toEqual([
      'works[0].group: 本編（canon: main）には group が必要',
    ]);
    expect(check({ group: null, canon: 'related' })).toEqual([]);
  });

  it.each([
    ['movie', 'episodes'],
    ['animated_movie', 'episodes'],
    ['live_series', 'runtimeMinutes'],
    ['animated_series', 'runtimeMinutes'],
  ])('%s で %s は使えない', (type, field) => {
    const found = check({ type, [field]: 3 });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(`works[0].${field}: `);
  });

  it('使う欄の値と null、special の両方は許す', () => {
    expect(check({ type: 'movie', runtimeMinutes: 120 })).toEqual([]);
    expect(check({ type: 'live_series', episodes: 6 })).toEqual([]);
    expect(check({ type: 'live_series', episodes: null, runtimeMinutes: null })).toEqual([]);
    expect(check({ type: 'special', episodes: 1, runtimeMinutes: 50 })).toEqual([]);
  });

  it.each(['', '  ', '\u3000\n'])('positioning が空 %j', (positioning) => {
    expect(check({ positioning })).toEqual(['works[0].positioning: positioning が空']);
  });

  it('prerequisites の自己参照と重複', () => {
    expect(check({ prerequisites: ['alpha'] })).toEqual([
      'works[0].prerequisites[0]: 自分自身 "alpha" は前提作品にできない',
    ]);
    expect(check({ prerequisites: ['bravo', 'bravo'] })).toEqual([
      'works[0].prerequisites[1]: 作品 "bravo" が2回ある',
    ]);
  });

  it('ほかの問題と一緒に全部出す', () => {
    const found = check({ titleJa: '', group: null, positioning: '', episodes: 2 });
    expect(found.map((line) => line.split(':')[0])).toEqual([
      'works[0].titleJa',
      'works[0].group',
      'works[0].episodes',
      'works[0].positioning',
    ]);
  });
});

describe('スキーマ違反のメッセージは日本語', () => {
  it.each<[Json, string]>([
    [{ titleJa: undefined }, 'works[0].titleJa: 項目がない'],
    [{ titleJa: '' }, 'works[0].titleJa: 空にできない'],
    [{ releaseDate: undefined }, 'works[0].releaseDate: 項目がない'],
    [{ releaseDate: '2001/01/01' }, 'works[0].releaseDate: 日付は YYYY-MM-DD で書く'],
    [{ canon: undefined }, 'works[0].canon: 項目がない'],
    [
      { type: 'film' },
      'works[0].type: "movie"、"live_series"、"animated_series"、"animated_movie"、"special" のどれかにする（今は "film"）',
    ],
    [{ type: 'special', episodes: '6' }, 'works[0].episodes: 数値で書く（今は文字列）'],
    [{ type: 'special', episodes: 1.5 }, 'works[0].episodes: 整数で書く（今は数値）'],
    [{ type: 'special', episodes: 0 }, 'works[0].episodes: 0 より大きい値にする'],
    [{ characters: 'x' }, 'works[0].characters: 配列で書く（今は文字列）'],
    [{ titelJa: 'x' }, 'works[0]: 知らない項目がある: "titelJa"'],
  ])('%j', (patch, expected) => {
    expect(check(patch)).toEqual([expected]);
  });
});
