import { describe, expect, it } from 'vitest';
import { listBackups, type StorageLike } from './storage';
import { createTrackerStore } from './store';
import { backupFile } from './transfer';

function fake(entries: Record<string, string>): StorageLike {
  const keys = Object.keys(entries);
  return {
    getItem: (key) => entries[key] ?? null,
    setItem: () => {
      throw new Error('読むだけ');
    },
    length: keys.length,
    key: (i) => keys[i] ?? null,
  };
}

describe('退避したデータ', () => {
  it('退避のキーだけを番号順に拾い、抜けた番号があっても続ける', () => {
    const storage = fake({
      'series-tracker:v1': '{}',
      'series-tracker:v1:backup-10': 'ten',
      'series-tracker:v1:backup-3': '{ 壊れた\r\n',
      'series-tracker:v1:backup': '',
      'series-tracker:v1:backup-old': 'x',
      'other:backup': 'x',
    });
    expect(listBackups(storage).map((b) => [b.number, b.raw])).toEqual([
      [1, ''],
      [3, '{ 壊れた\r\n'],
      [10, 'ten'],
    ]);
  });

  it('ないとき、触れないときは空', () => {
    expect(listBackups(null)).toEqual([]);
    expect(listBackups(fake({ 'series-tracker:v1': '{}' }))).toEqual([]);
    const blocked: StorageLike = {
      ...fake({}),
      length: 1,
      key: () => {
        throw new Error('禁止');
      },
    };
    expect(listBackups(blocked)).toEqual([]);
  });

  it('ファイルの中身は元の文字列のまま', () => {
    const raw = '\uFEFF{ "version": 9 ';
    const file = backupFile({ key: 'series-tracker:v1:backup-2', number: 2, raw }, '2026-12-23');
    expect(file).toEqual({ name: 'series-tracker-backup-2-2026-12-23.txt', text: raw });
  });

  it('壊れた JSON と知らない version で起動すると、元の文字列が順に取り出せる', () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => void map.set(key, value),
      get length() {
        return map.size;
      },
      key: (i) => [...map.keys()][i] ?? null,
    };
    const raws = ['\uFEFF{ 壊れた 👨‍👩‍👧\r\n', '{"version":2}\n'];
    for (const raw of raws) {
      map.set('series-tracker:v1', raw);
      createTrackerStore({ storage, series: [], getToday: () => '2026-12-23' }).start();
    }
    const store = createTrackerStore({ storage, series: [], getToday: () => '2026-12-23' });
    expect(store.backups().map((b) => b.raw)).toEqual(raws);
  });
});
