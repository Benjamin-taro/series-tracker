import { describe, expect, it } from 'vitest';
import { sample } from '../test/sample';
import { checkSeries } from './integrity';

const work = sample.works[0]!;
const check = (links: unknown) =>
  checkSeries([{ file: 'a.json', data: { ...sample, works: [{ ...work, links }, ...sample.works.slice(1)] } }]);
const link = (url: string, label = '公式') => ({ label, url });

describe('作品の links', () => {
  it('省略すると空になり、https のリンクは通る', () => {
    const { links, ...rest } = work;
    const omitted = checkSeries([{ file: 'a.json', data: { ...sample, works: [rest, ...sample.works.slice(1)] } }]);
    expect(omitted.issues).toEqual([]);
    expect(omitted.series[0]?.works[0]?.links).toEqual([]);
    expect(check([link('https://example.com/a'), link('https://example.org/', '配信')]).issues).toEqual([]);
  });

  it.each([
    'http://example.com/',
    'javascript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,x',
    '//example.com/',
    '/path',
    'https://',
    'https:example.com',
    'https://exa mple.com/',
    '',
  ])('%j は場所つきの日本語でエラーにし、画面に出さない', (url) => {
    const result = check([link(url)]);
    expect(result.series).toEqual([]);
    expect(result.issues[0]?.path).toBe('works[0].links[0].url');
    expect(result.issues[0]?.message).toContain('https');
  });

  it('同じ作品の中の url と label の重複を報告する', () => {
    const { issues } = check([
      link('https://example.com', 'A'),
      link('https://EXAMPLE.com/', 'B'),
      link('https://example.com/c', 'A'),
    ]);
    expect(issues.map((i) => i.path)).toEqual(['works[0].links[1].url', 'works[0].links[2].label']);
  });

  it('label が空、知らない項目はエラー', () => {
    expect(check([link('https://example.com/', '')]).issues[0]?.path).toBe('works[0].links[0].label');
    expect(check([{ ...link('https://example.com/'), icon: 'x' }]).series).toEqual([]);
  });
});
