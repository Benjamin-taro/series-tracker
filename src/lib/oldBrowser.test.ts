// Vite の既定のビルド対象には、Intl.Segmenter や URL.canParse がないブラウザがある。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkSchema } from '../schema';
import { sample } from '../test/sample';
import { checkSeries } from './integrity';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Intl.Segmenter がない環境', () => {
  it('読み込みで落ちず、コードポイントで数えて上限に収める', async () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    vi.resetModules();
    const { countChars, limitName } = await import('./routeName');
    expect(countChars('か\u3099𠮷')).toBe(3);
    expect(limitName('', 'あ'.repeat(60)).text).toBe('あ'.repeat(50));
  });
});

describe('URL.canParse がない環境', () => {
  const remove = () =>
    vi.stubGlobal(
      'URL',
      class extends URL {
        static canParse = undefined as never;
      },
    );

  it('url の書き方を同じように検査する', () => {
    remove();
    const ok = (url: string) => linkSchema.safeParse({ label: 'x', url }).success;
    expect(ok('https://example.com/a')).toBe(true);
    expect(ok('https://[')).toBe(false);
  });

  it('同じ url の重なりを見つける', () => {
    remove();
    const [first, ...rest] = sample.works;
    const links = [
      { label: 'a', url: 'https://example.com' },
      { label: 'b', url: 'https://EXAMPLE.com/' },
    ];
    const { issues } = checkSeries([
      { file: `${sample.id}.json`, data: { ...sample, works: [{ ...first, links }, ...rest] } },
    ]);
    expect(issues.map((i) => i.path)).toEqual(['works[0].links[1].url']);
  });
});
