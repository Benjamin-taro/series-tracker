import { describe, expect, it, vi } from 'vitest';
import { savedStateSchema, STORAGE_KEY, type SavedState } from '../schema';
import { sample } from '../test/sample';
import { createInitialState, entryOf, watchedOf } from './state';
import type { StorageLike } from './storage';
import { createTrackerStore } from './store';
import { exportFile, readImport, summarizeImport } from './transfer';
import { afterSheet, nextUndo, scheduleExpiry, stillStands, UNDO_MS, type Undo } from './undo';

const BACKUP = `${STORAGE_KEY}:backup`;
const added = { ...sample, id: 'added' };
const seededWork = sample.defaults.watched[0]!;

/** メモリ上の保存先。書き込みを数え、失敗もさせられる */
function fakeStorage(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[STORAGE_KEY, initial]]);
  const fail = { read: false, write: false };
  let writes = 0;
  const port: StorageLike = {
    getItem(key) {
      if (fail.read) throw new Error('SecurityError');
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      if (fail.write) throw new Error('QuotaExceededError');
      writes += 1;
      data.set(key, value);
    },
  };
  return {
    port,
    data,
    fail,
    writes: () => writes,
    saved: () => JSON.parse(data.get(STORAGE_KEY)!) as SavedState,
  };
}

function open(storage: StorageLike | null, series = [sample]) {
  const store = createTrackerStore({ storage, series, getToday: () => '2026-12-23' });
  store.start();
  return store;
}

const state = (store: ReturnType<typeof open>) => store.getSnapshot().state;

describe('保存と復元', () => {
  it('作るだけでは書かず、start を2回呼んでも書き込みは1回', () => {
    const fake = fakeStorage();
    const store = createTrackerStore({ storage: fake.port, series: [sample], getToday: () => '' });
    expect(fake.writes()).toBe(0);
    store.start();
    store.start();
    expect(fake.writes()).toBe(1);
    expect(savedStateSchema.parse(fake.saved())).toEqual(createInitialState([sample]));
  });

  it('変更のたびに保存し、開き直すと戻る。開くだけなら書かない', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    store.setHideSpoilers(false);
    const writes = fake.writes();

    const again = open(fake.port);
    expect(state(again)).toEqual(state(store));
    expect(entryOf(state(again), sample.id, 'x')).toEqual({ at: '2026-12-23' });
    expect(state(again).settings.hideSpoilers).toBe(false);
    expect(fake.writes()).toBe(writes);
  });

  it('シリーズが増えたら、そのシリーズにだけ初期値を入れる', () => {
    const fake = fakeStorage();
    open(fake.port).toggle(sample.id, seededWork);
    const store = open(fake.port, [sample, added]);
    expect(entryOf(state(store), sample.id, seededWork)).toBeNull();
    expect(entryOf(state(store), added.id, seededWork)).toEqual({ at: null });
    expect(fake.saved().seeded).toEqual([sample.id, added.id]);
  });

  it('読み込めなかったシリーズの記録は消さない', () => {
    const fake = fakeStorage();
    open(fake.port, [sample, added]).toggle(added.id, 'x');
    open(fake.port, [sample]).toggle(sample.id, 'y');
    expect(entryOf(fake.saved(), added.id, 'x')).not.toBeNull();
  });
});

describe('壊れたデータと知らない version', () => {
  it.each([
    ['{', 'broken'],
    ['', 'broken'],
    ['{"version":1}', 'broken'],
    ['{"version":2,"watched":{}}', 'unknown-version'],
  ])('%s は退避してから初期状態で始める', (raw, reason) => {
    const fake = fakeStorage(raw);
    const store = createTrackerStore({ storage: fake.port, series: [sample], getToday: () => '' });
    expect(fake.writes()).toBe(0);
    store.start();
    store.start();
    expect(fake.data.get(BACKUP)).toBe(raw);
    expect(fake.saved()).toEqual(createInitialState([sample]));
    expect(store.getSnapshot().recovery).toEqual({ backupKey: BACKUP, reason, when: 'load' });
    expect([...fake.data.keys()]).toHaveLength(2);
  });

  it('退避を繰り返しても前の退避を残し、同じ中身は増やさない', () => {
    const fake = fakeStorage('one');
    open(fake.port);
    for (const raw of ['two', 'three', 'one']) {
      fake.data.set(STORAGE_KEY, raw);
      open(fake.port);
    }
    expect(fake.data.get(BACKUP)).toBe('one');
    expect(fake.data.get(`${BACKUP}-2`)).toBe('two');
    expect(fake.data.get(`${BACKUP}-3`)).toBe('three');
    expect(fake.data.has(`${BACKUP}-4`)).toBe(false);
  });

  it('退避できなければ、元のデータを上書きしない。直ったら退避して保存する', () => {
    const fake = fakeStorage('broken');
    fake.fail.write = true;
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    expect(fake.data.get(STORAGE_KEY)).toBe('broken');
    expect(store.getSnapshot().problem).toBe('backup-failed');
    expect(entryOf(state(store), sample.id, 'x')).not.toBeNull();

    fake.fail.write = false;
    store.toggle(sample.id, 'y');
    expect(fake.data.get(BACKUP)).toBe('broken');
    expect(entryOf(fake.saved(), sample.id, 'x')).not.toBeNull();
    expect(store.getSnapshot().problem).toBeNull();
  });

  it('開いている間に壊れたら、退避してこのタブの内容で保存する', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    fake.data.set(STORAGE_KEY, 'junk');
    store.toggle(sample.id, 'y');
    expect(fake.data.get(BACKUP)).toBe('junk');
    expect(entryOf(fake.saved(), sample.id, 'x')).not.toBeNull();
    expect(store.getSnapshot().recovery?.when).toBe('running');
  });

  it('開いている間に新しい形式で保存されたら、上書きしない', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    fake.data.set(STORAGE_KEY, '{"version":2}');
    store.refresh();
    expect(store.getSnapshot().problem).toBe('newer-version');
    store.toggle(sample.id, 'x');
    expect(fake.data.get(STORAGE_KEY)).toBe('{"version":2}');
  });
});

describe('保存の失敗', () => {
  it('操作は続けられ、直るまで知らせて、直ったら全部保存する', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    fake.fail.write = true;
    store.toggle(sample.id, 'x');
    store.toggle(sample.id, 'y');
    expect(store.getSnapshot().problem).toBe('write-failed');
    expect(entryOf(state(store), sample.id, 'x')).not.toBeNull();

    fake.fail.write = false;
    store.toggle(sample.id, 'z');
    expect(store.getSnapshot().problem).toBeNull();
    expect(Object.keys(watchedOf(fake.saved(), sample.id))).toEqual(
      expect.arrayContaining(['x', 'y', 'z']),
    );
  });

  it('localStorage が使えなくても操作できる', () => {
    const fake = fakeStorage();
    fake.fail.read = true;
    for (const storage of [null, fake.port]) {
      const store = open(storage);
      store.toggle(sample.id, 'x');
      expect(store.getSnapshot().problem).toBe('unavailable');
      expect(entryOf(state(store), sample.id, 'x')).not.toBeNull();
    }
    expect(fake.writes()).toBe(0);
  });
});

describe('2つのタブ', () => {
  it('知らせが届く前に操作しても、相手の変更を消さない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    const b = open(fake.port);
    a.toggle(sample.id, 'x');
    b.toggle(sample.id, 'y');
    expect(entryOf(fake.saved(), sample.id, 'x')).not.toBeNull();
    expect(entryOf(fake.saved(), sample.id, 'y')).not.toBeNull();
  });

  it('refresh で相手の変更を映し、書き込まない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    const b = open(fake.port);
    a.toggle(sample.id, 'x');
    const writes = fake.writes();
    let notified = 0;
    b.subscribe(() => (notified += 1));
    b.refresh();
    expect(entryOf(state(b), sample.id, 'x')).not.toBeNull();
    expect(notified).toBe(1);
    expect(fake.writes()).toBe(writes);
  });
});

describe('エクスポートとインポート', () => {
  const file = (text: string) => ({ text: () => Promise.resolve(text) });

  it('書き出して読み込むと同じ状態に戻る', async () => {
    const store = open(fakeStorage().port);
    store.toggle(sample.id, 'unknown-work');
    store.setHideSpoilers(false);
    const exported = exportFile(state(store), '2026-12-23');
    expect(exported.name).toBe('series-tracker-2026-12-23.json');

    const other = open(fakeStorage().port);
    const result = await readImport(file(exported.text));
    if (!result.ok) throw new Error(result.message);
    other.replace(result.state);
    expect(state(other)).toEqual(state(store));
    expect(other.getSnapshot().generation).toBe(1);
  });

  it.each(['', 'text', '[]', '{"version":1}', '{"version":9}', '<img src=x onerror=alert(1)>'])(
    '%s は拒否する',
    async (text) => {
      expect((await readImport(file(text))).ok).toBe(false);
    },
  );

  it('開けないファイルも拒否する', async () => {
    const result = await readImport({ text: () => Promise.reject(new Error('read')) });
    expect(result.ok).toBe(false);
  });

  it('ファイルにないシリーズは初期値を入れ、知らないシリーズは持ち続ける', () => {
    const fake = fakeStorage();
    const store = open(fake.port, [sample, added]);
    const incoming = createInitialState([{ ...sample, id: 'gone' }]);
    expect(summarizeImport([sample, added], state(store), incoming)).toContainEqual({
      seriesId: 'gone',
      title: null,
      watched: { now: 0, next: sample.defaults.watched.length },
      routes: { now: 0, next: sample.defaults.routes.length },
    });
    store.replace(incoming);
    expect(fake.saved().seeded).toEqual(['gone', sample.id, added.id]);
    expect(entryOf(fake.saved(), added.id, seededWork)).toEqual({ at: null });
  });

  it('__proto__ などのキーがあっても壊れない', async () => {
    const text =
      '{"version":1,"watched":{"__proto__":{"a":{"at":null}},"constructor":{"__proto__":{"at":null},"toString":{"at":null}}},"routes":{"__proto__":[]},"seeded":["__proto__"],"settings":{"hideSpoilers":true}}';
    const result = await readImport(file(text));
    if (!result.ok) throw new Error(result.message);
    const store = open(fakeStorage().port);
    expect(() => summarizeImport([sample], state(store), result.state)).not.toThrow();
    store.replace(result.state);
    store.toggle(sample.id, 'x');
    expect(entryOf(state(store), sample.id, 'x')).not.toBeNull();
    expect(({} as Record<string, unknown>).a).toBeUndefined();
  });
});

describe('初期状態に戻す', () => {
  it('記録と設定を戻して保存する', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    store.setHideSpoilers(false);
    store.reset();
    expect(fake.saved()).toEqual(createInitialState([sample]));
  });
});

describe('取り消し', () => {
  const imported = () => {
    const next = createInitialState([sample]);
    next.watched[sample.id]!['x'] = { at: '2020-01-01' };
    return next;
  };

  it('自分のチェックで書いた記録を返し、取り消すと未視聴に戻る', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    const written = store.toggle(sample.id, 'x');
    expect(written).toEqual({ at: '2026-12-23' });
    store.undoCheck(sample.id, 'x', written!);
    expect(entryOf(fake.saved(), sample.id, 'x')).toBeNull();
    store.toggle(sample.id, 'x');
    expect(store.toggle(sample.id, 'x')).toBeNull();
  });

  it('あとから別タブが読み込んだ記録は、取り消しで消えない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    const b = open(fake.port);
    const written = a.toggle(sample.id, 'x')!;
    b.replace(imported());
    a.undoCheck(sample.id, 'x', written);
    expect(entryOf(fake.saved(), sample.id, 'x')).toEqual({ at: '2020-01-01' });
    expect(entryOf(state(a), sample.id, 'x')).toEqual({ at: '2020-01-01' });
  });

  it('別タブの日付を残したチェックは、取り消せる記録を返さない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    open(fake.port).replace(imported());
    expect(a.toggle(sample.id, 'x')).toBeNull();
    expect(entryOf(fake.saved(), sample.id, 'x')).toEqual({ at: '2020-01-01' });
  });

  it('保存できていないチェックも取り消せる', () => {
    const fake = fakeStorage();
    const store = open(fake.port);
    fake.fail.write = true;
    const written = store.toggle(sample.id, 'x')!;
    store.undoCheck(sample.id, 'x', written);
    fake.fail.write = false;
    store.toggle(sample.id, 'y');
    expect(entryOf(fake.saved(), sample.id, 'x')).toBeNull();
  });

  const undo: Undo = { workId: 'x', written: { at: '2026-12-23' }, generation: 0, waitingForSheet: false };

  it('ボタンは、書いた記録がそのまま残っている間だけ出す', () => {
    expect(stillStands(undo, { x: { at: '2026-12-23' } }, 0)).toBe(true);
    expect(stillStands(undo, { x: { at: '2020-01-01' } }, 0)).toBe(false);
    expect(stillStands(undo, { x: { at: null } }, 0)).toBe(false);
    expect(stillStands(undo, {}, 0)).toBe(false);
    expect(stillStands(undo, { x: { at: '2026-12-23' } }, 1)).toBe(false);
  });

  it('行が消えたチェックで置き換え、同じ作品を外したら引っ込める', () => {
    const change = (workId: string, removesRow: boolean, written = true) => ({
      workId,
      written: written ? { at: '2026-12-23' } : null,
      generation: 0,
      fromSheet: false,
      removesRow,
    });
    const first = nextUndo(null, change('a', true));
    expect(first?.workId).toBe('a');
    expect(nextUndo(first, change('b', true))?.workId).toBe('b');
    expect(nextUndo(first, change('b', false))).toBe(first);
    expect(nextUndo(first, change('b', true, false))).toBe(first);
    expect(nextUndo(first, change('a', false, false))).toBeNull();
    expect(nextUndo(null, change('a', true, false))).toBeNull();
  });

  describe('期限', () => {
    const run = (target: Undo, sheetOpen: boolean, held: boolean) => {
      vi.useFakeTimers();
      const onExpire = vi.fn();
      const cancel = scheduleExpiry(target, { sheetOpen, held }, globalThis, onExpire);
      vi.advanceTimersByTime(UNDO_MS - 1);
      expect(onExpire).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      cancel();
      vi.useRealTimers();
      return onExpire.mock.calls.length;
    };
    const fromSheet = { ...undo, waitingForSheet: true };

    it('シートが開いていても期限が来る。乗っている間は来ない', () => {
      expect(run(undo, false, false)).toBe(1);
      expect(run(undo, true, false)).toBe(1);
      expect(run(undo, false, true)).toBe(0);
    });

    it('シートの中でのチェックは、閉じるまで待ち、閉じたあとは1回だけ', () => {
      expect(run(fromSheet, true, false)).toBe(0);
      expect(afterSheet(fromSheet, true)).toBe(fromSheet);
      const closed = afterSheet(fromSheet, false)!;
      expect(run(closed, false, false)).toBe(1);
      expect(run(closed, true, false)).toBe(1);
      expect(afterSheet(closed, false)).toBe(closed);
    });
  });
});

describe('全部の置き換えが保存できないとき', () => {
  it.each(['reset', 'replace'] as const)('%s は取りやめ、あとで別タブの記録を消さない', (how) => {
    const fake = fakeStorage();
    const a = open(fake.port);
    a.toggle(sample.id, 'kept');
    fake.fail.write = true;
    a.toggle(sample.id, 'unsaved');
    const before = state(a);
    const result = how === 'reset' ? a.reset() : a.replace(createInitialState([sample]));
    expect(result).toBe('failed');
    expect(state(a)).toEqual(before);
    expect(a.getSnapshot().generation).toBe(0);
    expect(a.getSnapshot().problem).toBe('write-failed');

    fake.fail.write = false;
    open(fake.port).toggle(sample.id, 'other');
    a.toggle(sample.id, 'last');
    expect(Object.keys(watchedOf(fake.saved(), sample.id))).toEqual(
      expect.arrayContaining(['kept', 'unsaved', 'other', 'last']),
    );
  });

  it('保存できたら saved を返す', () => {
    expect(open(fakeStorage().port).reset()).toBe('saved');
  });

  it('localStorage に触れない環境では、メモリ上だけ置き換える', () => {
    const store = open(null);
    store.toggle(sample.id, 'x');
    expect(store.reset()).toBe('memory');
    expect(state(store)).toEqual(createInitialState([sample]));
    expect(store.getSnapshot().generation).toBe(1);
    expect(store.getSnapshot().problem).toBe('unavailable');
  });

  it('読めなくなっていた間の置き換えは、読めるようになっても書き戻さない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    fake.fail.read = true;
    a.reset();
    fake.fail.read = false;
    open(fake.port).toggle(sample.id, 'other');
    a.toggle(sample.id, 'y');
    expect(entryOf(fake.saved(), sample.id, 'other')).not.toBeNull();
  });
});

describe('起動時から読めないデータがあり、保存先に書けないとき', () => {
  it.each(['{"version":2}', 'junk'])('%s は退避できるまで知らせを変えない', (raw) => {
    const fake = fakeStorage(raw);
    fake.fail.write = true;
    const store = open(fake.port);
    store.start();
    store.refresh();
    store.toggle(sample.id, 'x');
    expect(store.getSnapshot().problem).toBe('backup-failed');
    expect(fake.data.get(STORAGE_KEY)).toBe(raw);

    fake.fail.write = false;
    store.toggle(sample.id, 'y');
    expect(fake.data.get(BACKUP)).toBe(raw);
    expect(entryOf(fake.saved(), sample.id, 'x')).not.toBeNull();
    expect(store.getSnapshot().problem).toBeNull();
    expect(store.getSnapshot().recovery?.when).toBe('load');
  });

  it('退避だけできて書けなかったあとも、次の操作で保存する', () => {
    const fake = fakeStorage('{"version":2}');
    fake.data.set(BACKUP, '{"version":2}');
    fake.fail.write = true;
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    expect(store.getSnapshot().problem).toBe('write-failed');
    fake.fail.write = false;
    store.toggle(sample.id, 'y');
    expect(entryOf(fake.saved(), sample.id, 'x')).not.toBeNull();
    expect(store.getSnapshot().problem).toBeNull();
  });
});

describe('起動時に読めなかったデータが、別タブで直った場合', () => {
  it.each(['refresh', 'toggle'] as const)('%s で読んだあとは、起動時の扱いをやめる', (how) => {
    const raw = '{"version":2}';
    const fake = fakeStorage(raw);
    fake.fail.write = true;
    const a = open(fake.port);
    fake.fail.write = false;
    fake.data.set(STORAGE_KEY, JSON.stringify(createInitialState([sample])));
    if (how === 'refresh') a.refresh();
    else a.toggle(sample.id, 'x');

    // 同じ文字列がまた現れたら、新しい版の別タブが書いたもの
    fake.data.set(STORAGE_KEY, raw);
    a.toggle(sample.id, 'y');
    expect(fake.data.get(STORAGE_KEY)).toBe(raw);
    expect(a.getSnapshot().problem).toBe('newer-version');
  });
});

describe('refresh と未保存の変更', () => {
  it('警告を消さず、変更も捨てない', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    fake.fail.write = true;
    a.toggle(sample.id, 'x');
    fake.fail.write = false;
    open(fake.port).toggle(sample.id, 'y');
    a.refresh();
    expect(a.getSnapshot().problem).toBe('write-failed');
    expect(entryOf(state(a), sample.id, 'x')).not.toBeNull();
    expect(entryOf(state(a), sample.id, 'y')).not.toBeNull();
  });
});

describe('2つのタブで、知らせが届かないまま操作した場合', () => {
  it('同じ作品を両方でチェックしたら、先の日付を残して視聴済みのまま', () => {
    const fake = fakeStorage();
    const make = (today: string) => {
      const store = createTrackerStore({
        storage: fake.port,
        series: [sample],
        getToday: () => today,
      });
      store.start();
      return store;
    };
    const a = make('2026-01-01');
    const b = make('2026-02-02');
    a.toggle(sample.id, 'x');
    b.toggle(sample.id, 'x');
    expect(entryOf(fake.saved(), sample.id, 'x')).toEqual({ at: '2026-01-01' });
  });

  it('同じ作品を両方で外したら、未視聴のまま', () => {
    const fake = fakeStorage();
    open(fake.port).toggle(sample.id, 'x');
    const a = open(fake.port);
    const b = open(fake.port);
    a.toggle(sample.id, 'x');
    b.toggle(sample.id, 'x');
    expect(entryOf(fake.saved(), sample.id, 'x')).toBeNull();
  });

  it.each(['reset', 'replace'] as const)('片方の %s を、もう片方が書き戻さない', (how) => {
    const fake = fakeStorage();
    const a = open(fake.port);
    a.toggle(sample.id, 'old');
    a.setHideSpoilers(false);
    const b = open(fake.port);
    if (how === 'reset') a.reset();
    else a.replace(createInitialState([sample]));
    b.toggle(sample.id, 'new');
    expect(entryOf(fake.saved(), sample.id, 'old')).toBeNull();
    expect(entryOf(fake.saved(), sample.id, 'new')).not.toBeNull();
    expect(fake.saved().settings.hideSpoilers).toBe(true);
  });

  it('保存に失敗している間の相手の変更も、直ったあとに両方残る', () => {
    const fake = fakeStorage();
    const a = open(fake.port);
    const b = open(fake.port);
    fake.fail.write = true;
    a.toggle(sample.id, 'x');
    fake.fail.write = false;
    b.toggle(sample.id, 'y');
    a.refresh();
    expect(a.getSnapshot().problem).toBe('write-failed');
    a.toggle(sample.id, 'z');
    expect(Object.keys(watchedOf(fake.saved(), sample.id))).toEqual(
      expect.arrayContaining(['x', 'y', 'z']),
    );
    expect(a.getSnapshot().problem).toBeNull();
  });
});

describe('画面にないシリーズと作品の記録', () => {
  it('操作、書き出し、読み込みを通して残る', async () => {
    const source = createInitialState([sample]);
    source.watched['ghost'] = { g1: { at: '2020-01-01' } };
    source.watched[sample.id]!['unknown'] = { at: '2019-05-05' };
    source.routes['ghost'] = [{ id: 'r', name: 'R', items: [{ workId: 'g1' }] }];
    source.seeded.push('ghost');
    const fake = fakeStorage(JSON.stringify(source));
    const store = open(fake.port);
    store.toggle(sample.id, 'x');
    store.setHideSpoilers(false);
    const text = exportFile(state(store), '2026-12-23').text;
    const result = await readImport({ text: () => Promise.resolve(`\uFEFF${text}`) });
    if (!result.ok) throw new Error(result.message);
    store.replace(result.state);
    for (const saved of [fake.saved(), result.state]) {
      expect(saved.watched['ghost']).toEqual(source.watched['ghost']);
      expect(saved.routes['ghost']).toEqual(source.routes['ghost']);
      expect(entryOf(saved, sample.id, 'unknown')).toEqual({ at: '2019-05-05' });
    }
  });
});
