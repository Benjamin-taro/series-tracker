import { describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '../schema';
import { createLangStore, LANG_KEY, namesOf, titlesOf } from './lang';
import { loadSeries } from './loadSeries';
import { listBackups } from './storage';

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    get length() {
      return data.size;
    },
    key: (index: number) => [...data.keys()][index] ?? null,
  };
}

describe('題名と人物名の言語 (D-027)', () => {
  it('選んだ言語を大きく、もう一方を添える', () => {
    const work = { titleJa: '甲', titleOriginal: 'A' };
    expect(titlesOf(work, 'ja')).toEqual({ main: '甲', sub: 'A' });
    expect(titlesOf(work, 'en')).toEqual({ main: 'A', sub: '甲' });
    expect(namesOf('乙', { en: 'B', aka: [] }, 'ja')).toEqual({ main: '乙', sub: 'B' });
    expect(namesOf('乙', { en: 'B', aka: [] }, 'en')).toEqual({ main: 'B', sub: '乙' });
    expect(namesOf('K-2', { en: null, aka: [] }, 'en')).toEqual({ main: 'K-2', sub: null });
  });

  it('src/data の題名は、どちらの言語でも同じシリーズの中で重ならない', () => {
    const { series } = loadSeries(
      import.meta.glob('../data/*.json', { eager: true, import: 'default' }),
    );
    expect(series.length).toBeGreaterThan(0);
    for (const { works } of series) {
      for (const lang of ['ja', 'en'] as const) {
        const titles = works.map((work) => titlesOf(work, lang).main);
        expect(titles.filter((title, i) => titles.indexOf(title) !== i)).toEqual([]);
      }
    }
  });

  it('最初は日本語で、選ぶと保存して次も使う', () => {
    const storage = memory();
    const store = createLangStore(storage);
    let calls = 0;
    const stop = store.subscribe(() => calls++);
    expect(store.getSnapshot()).toBe('ja');
    expect(storage.data.size).toBe(0);
    store.set('en');
    expect(calls).toBe(1);
    expect(createLangStore(storage).getSnapshot()).toBe('en');
    stop();
    store.set('ja');
    expect(calls).toBe(1);
  });

  it('視聴記録には触れず、退避データにも数えない', () => {
    const storage = memory({ [STORAGE_KEY]: 'そのまま' });
    createLangStore(storage).set('en');
    expect([...storage.data]).toEqual([
      [STORAGE_KEY, 'そのまま'],
      [LANG_KEY, 'en'],
    ]);
    expect(listBackups(storage)).toEqual([]);
  });

  it('知らない値は日本語にし、別のタブの変更は refresh で映す', () => {
    const storage = memory({ [LANG_KEY]: 'fr' });
    const store = createLangStore(storage);
    expect(store.getSnapshot()).toBe('ja');
    storage.setItem(LANG_KEY, 'en');
    store.refresh();
    expect(store.getSnapshot()).toBe('en');
  });

  it('保存できない環境でも、開いている間は切り替えられる', () => {
    const fail = () => {
      throw new Error('blocked');
    };
    for (const storage of [
      null,
      { getItem: fail, setItem: fail },
      { getItem: () => null, setItem: fail },
    ]) {
      const store = createLangStore(storage);
      store.set('en');
      store.refresh();
      expect(store.getSnapshot()).toBe('en');
    }
  });
});
