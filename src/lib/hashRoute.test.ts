import { describe, expect, it } from 'vitest';
import { formatHash, parseHash } from './hashRoute';

const series = [
  { id: 'first', works: [{ id: 'a' }, { id: 'b' }] },
  { id: 'second', works: [{ id: 'c' }] },
];

describe('parseHash', () => {
  it('シリーズと作品を読む', () => {
    expect(parseHash('#/second', series)).toEqual({ seriesId: 'second', workId: null });
    expect(parseHash('#/second/work/c', series)).toEqual({ seriesId: 'second', workId: 'c' });
  });

  it.each(['', '#', '#/', '#/unknown', '#/unknown/work/a'])(
    '%j は先頭のシリーズの一覧にする',
    (hash) => {
      expect(parseHash(hash, series)).toEqual({ seriesId: 'first', workId: null });
    },
  );

  it.each([
    '#/first/work/unknown',
    '#/first/work/c',
    '#/first/work',
    '#/first/other/a',
    '#/first/work/a/extra',
  ])('%j はシートを開かない', (hash) => {
    expect(parseHash(hash, series)).toEqual({ seriesId: 'first', workId: null });
  });

  it('シリーズがなければ null', () => {
    expect(parseHash('#/first', [])).toBeNull();
  });

  it('formatHash した結果は元に戻る', () => {
    const route = { seriesId: 'first', workId: 'b' };
    expect(parseHash(formatHash(route), series)).toEqual(route);
  });
});
