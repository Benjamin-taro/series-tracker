import { describe, expect, it } from 'vitest';
import { savedStateSchema, STORAGE_KEY, type Route, type SavedState } from '../schema';
import { sample } from '../test/sample';
import { loadSeries } from './loadSeries';
import { routeProgress } from './progress';
import {
  addCandidates,
  addRouteItem,
  createRoute,
  deleteRoute,
  moveRouteItem,
  removeRouteItem,
  renameRoute,
  routeEntries,
  routeIdSeed,
  setItemNote,
  setItemOptional,
  uniqueRouteId,
} from './routes';
import { createInitialState, routesOf, watchedOf } from './state';
import type { StorageLike } from './storage';
import { createTrackerStore } from './store';
import { exportFile, readImport } from './transfer';

const S = sample.id;
const [a, b, c] = sample.works.map((w) => w.id) as [string, string, string];
const GONE = 'gone-work';

const withRoutes = (...routes: Route[]): SavedState => ({
  ...createInitialState([sample]),
  routes: { [S]: routes },
});
const route = (id: string, ...workIds: string[]): Route => ({
  id,
  name: id,
  items: workIds.map((workId) => ({ workId })),
});
const order = (state: SavedState, routeId = 'r') =>
  routesOf(state, S)
    .find((r) => r.id === routeId)!
    .items.map((i) => i.workId);
const items = (state: SavedState) => routesOf(state, S)[0]!.items;

describe('ルートの編集', () => {
  const base = withRoutes(route('r', a, b, c));

  it('追加は末尾。同じ作品は2回入れない', () => {
    const one = withRoutes(route('r', a));
    expect(order(addRouteItem(one, S, 'r', b))).toEqual([a, b]);
    expect(addRouteItem(one, S, 'r', a)).toBe(one);
  });

  it('外す。元の状態は書き換えない', () => {
    expect(order(removeRouteItem(base, S, 'r', b))).toEqual([a, c]);
    expect(order(base)).toEqual([a, b, c]);
  });

  it('上下に動かす。端では何もしない', () => {
    expect(order(moveRouteItem(base, S, 'r', b, 'up', sample.works))).toEqual([b, a, c]);
    expect(order(moveRouteItem(base, S, 'r', b, 'down', sample.works))).toEqual([a, c, b]);
    expect(moveRouteItem(base, S, 'r', a, 'up', sample.works)).toBe(base);
    expect(moveRouteItem(base, S, 'r', c, 'down', sample.works)).toBe(base);
  });

  it('データにない作品は元の位置に残し、見えている作品どうしで入れ替える', () => {
    const state = withRoutes(route('r', GONE, a, 'gone-2', b));
    expect(order(moveRouteItem(state, S, 'r', b, 'up', sample.works))).toEqual([
      GONE,
      b,
      'gone-2',
      a,
    ]);
    // 見えている中で先頭なら、前にデータにない作品があっても端
    expect(moveRouteItem(state, S, 'r', a, 'up', sample.works)).toBe(state);
    expect(order(removeRouteItem(state, S, 'r', a))).toEqual([GONE, 'gone-2', b]);
    expect(order(addRouteItem(state, S, 'r', c))).toEqual([GONE, a, 'gone-2', b, c]);
    expect(routeEntries(routesOf(state, S)[0]!, sample.works).map((e) => e.work.id)).toEqual([a, b]);
  });

  it('任意の切り替えとメモ。外したら項目ごと消す', () => {
    const on = setItemNote(setItemOptional(base, S, 'r', a, true), S, 'r', a, ' メモ ');
    expect(items(on)[0]).toEqual({ workId: a, optional: true, note: 'メモ' });
    const off = setItemNote(setItemOptional(on, S, 'r', a, false), S, 'r', a, '  ');
    expect(items(off)[0]).toStrictEqual({ workId: a });
  });

  it('ルートの作成、名前の変更、削除。名前は空にできない', () => {
    const made = createRoute(base, S, 'n', ' 新しい ');
    expect(routesOf(made, S)[1]).toEqual({ id: 'n', name: '新しい', items: [] });
    expect(createRoute(base, S, 'n', '  ')).toBe(base);
    expect(createRoute(base, S, 'r', '別名')).toBe(base);
    expect(routesOf(renameRoute(base, S, 'r', '改名'), S)[0]!.name).toBe('改名');
    expect(renameRoute(base, S, 'r', ' ')).toBe(base);
    expect(routesOf(deleteRoute(base, S, 'r'), S)).toEqual([]);
  });

  it('対象のルートや作品がなければ、同じ状態を返す', () => {
    for (const next of [
      renameRoute(base, S, 'x', '名前'),
      deleteRoute(base, S, 'x'),
      addRouteItem(base, S, 'x', a),
      removeRouteItem(base, S, 'r', GONE),
      moveRouteItem(base, S, 'r', GONE, 'up', sample.works),
      setItemNote(base, S, 'r', GONE, 'メモ'),
      setItemOptional(base, S, 'x', a, true),
    ]) {
      expect(next).toBe(base);
    }
  });

  it('id は渡した乱数から作り、重なれば番号を足す', () => {
    expect(routeIdSeed(() => 0)).toBe('route-00000000');
    expect(uniqueRouteId('route-x', ['route-x', 'route-x-2'])).toBe('route-x-3');
  });

  it('追加の候補は邦題か英語の題名で探し、ルートにある作品を出さない', () => {
    const works = [
      { ...sample.works[0]!, id: 'x', titleJa: 'アイアンマン２', titleOriginal: 'Iron Man 2' },
      { ...sample.works[0]!, id: 'y', titleJa: 'シビル・ウォー／キャプテン', titleOriginal: 'Civil War' },
    ];
    const empty = route('r');
    const found = (query: string) => addCandidates(works, empty, query).map((w) => w.id);
    expect(found('')).toEqual(['x', 'y']);
    expect(found('あいあんまん2')).toEqual(['x']);
    expect(found('シビルウォー')).toEqual(['y']);
    expect(found('ironman')).toEqual(['x']);
    expect(found('ＣＩＶＩＬ')).toEqual(['y']);
    expect(addCandidates(works, route('r', 'x'), '').map((w) => w.id)).toEqual(['y']);
  });
});

function memory() {
  const data = new Map<string, string>();
  const port: StorageLike = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
  return { port, saved: () => JSON.parse(data.get(STORAGE_KEY)!) as SavedState };
}

const open = (storage: StorageLike, series = [sample], random = () => 0.5) => {
  const store = createTrackerStore({ storage, series, getToday: () => '2026-12-23', random });
  store.start();
  return store;
};

/** 既定ルートを持つシリーズ */
const seeded = {
  ...sample,
  defaults: { watched: [], routes: [route('r', a, b)] },
};

describe('ルートの保存', () => {
  it('2つのタブで別々の所を編集しても、互いの変更を消さない', () => {
    const fake = memory();
    const one = open(fake.port, [seeded], () => 0.1);
    const two = open(fake.port, [seeded], () => 0.9);
    const made = two.createRoute(S, '二つ目')!;
    one.setRouteItemNote(S, 'r', a, 'こちら');
    two.setRouteItemOptional(S, 'r', b, true);
    one.addRouteItem(S, made, c);
    two.toggle(S, a);

    const saved = fake.saved();
    expect(routesOf(saved, S)[0]!.items).toEqual([
      { workId: a, note: 'こちら' },
      { workId: b, optional: true },
    ]);
    expect(order(saved, made)).toEqual([c]);
    expect(Object.keys(watchedOf(saved, S))).toContain(a);
  });

  it('同じ乱数でも、作る id は重ならない', () => {
    const fake = memory();
    const one = open(fake.port);
    const two = open(fake.port);
    const ids = [one.createRoute(S, '一'), two.createRoute(S, '二')];
    expect(new Set(ids).size).toBe(2);
    expect(routesOf(fake.saved(), S).map((r) => r.id)).toEqual(expect.arrayContaining(ids));
    expect(one.createRoute(S, '  ')).toBeNull();
  });

  it('もう片方で消えたルートや作品への操作は、何も起こさない', () => {
    const fake = memory();
    const one = open(fake.port, [seeded]);
    const two = open(fake.port, [seeded]);
    one.removeRouteItem(S, 'r', a);
    two.setRouteItemNote(S, 'r', a, 'メモ');
    two.moveRouteItem(S, 'r', a, 'down');
    expect(order(fake.saved())).toEqual([b]);

    one.deleteRoute(S, 'r');
    two.addRouteItem(S, 'r', c);
    two.renameRoute(S, 'r', '改名');
    expect(routesOf(fake.saved(), S)).toEqual([]);
    expect(two.getSnapshot().problem).toBeNull();
  });

  it('既定のルートは消しても変えても戻らず、初期状態に戻すと戻る', () => {
    for (const edit of [
      (s: ReturnType<typeof open>) => s.deleteRoute(S, 'r'),
      (s: ReturnType<typeof open>) => s.removeRouteItem(S, 'r', a),
    ]) {
      const fake = memory();
      const store = open(fake.port, [seeded]);
      edit(store);
      const edited = routesOf(fake.saved(), S);
      const again = open(fake.port, [seeded]);
      expect(routesOf(again.getSnapshot().state, S)).toEqual(edited);
      again.reset();
      expect(routesOf(fake.saved(), S)).toEqual(seeded.defaults.routes);
    }
    expect(seeded.defaults.routes[0]!.items).toHaveLength(2);
  });

  it('編集した内容は、エクスポートとインポートで往復する', async () => {
    const fake = memory();
    const store = open(fake.port, [seeded]);
    store.createRoute(S, '二つ目');
    store.setRouteItemNote(S, 'r', a, 'メモ');
    store.moveRouteItem(S, 'r', b, 'up');
    const state = store.getSnapshot().state;
    expect(savedStateSchema.parse(state)).toEqual(state);

    const file = exportFile(state, '2026-12-23');
    const result = await readImport({ text: async () => file.text });
    expect(result).toEqual({ ok: true, state });
  });

  it('同じシリーズでルートの id が重なるファイルは拒否する。別のシリーズなら通す', async () => {
    const read = (state: SavedState) => readImport({ text: async () => JSON.stringify(state) });
    const dup = await read(withRoutes(route('r'), route('r', a)));
    expect(dup).toMatchObject({ ok: false, message: expect.stringContaining('重なっている') });
    const across = { ...withRoutes(route('r')), routes: { x: [route('r')], y: [route('r')] } };
    expect((await read(across)).ok).toBe(true);
  });
});

describe('実データ', () => {
  const { series } = loadSeries(
    import.meta.glob('../data/*.json', { eager: true, import: 'default' }),
  );

  it('「Doomsday予習」の分母は 8', () => {
    const mcu = series.find((s) => s.id === 'mcu')!;
    const prep = routesOf(createInitialState(series), 'mcu').find((r) => r.id === 'doomsday-prep')!;
    expect(routeProgress(prep, mcu.works, {}).total).toBe(8);
  });
});

describe('実データの既定ルート', () => {
  const { series } = loadSeries(
    import.meta.glob('../data/*.json', { eager: true, import: 'default' }),
  );
  const mcu = series.find((s) => s.id === 'mcu')!;
  const initial = createInitialState(series);
  const prep = routesOf(initial, 'mcu').find((r) => r.id === 'doomsday-prep')!;
  const done = (...ids: string[]) =>
    routeProgress(prep, mcu.works, Object.fromEntries(ids.map((id) => [id, { at: null }]))).done;

  it('順番、任意、メモは ARCHITECTURE §3.4 のとおり', () => {
    expect(prep.items).toStrictEqual([
      { workId: 'captain-america-the-first-avenger' },
      { workId: 'avengers' },
      { workId: 'captain-america-civil-war' },
      { workId: 'avengers-infinity-war' },
      { workId: 'avengers-endgame', note: 'Encore版で観る' },
      { workId: 'loki-s1' },
      { workId: 'loki-s2' },
      { workId: 'thunderbolts', optional: true },
      { workId: 'fantastic-four-first-steps' },
    ]);
  });

  it('最初は 0/8。任意の作品を観ても変わらない', () => {
    expect(routeProgress(prep, mcu.works, watchedOf(initial, 'mcu'))).toEqual({
      done: 0,
      total: 8,
    });
    expect(done('thunderbolts')).toBe(0);
    expect(done('thunderbolts', 'loki-s1')).toBe(1);
  });
});

describe('同じ作品が2回ある項目（手で書き換えたファイルなど）', () => {
  const state = withRoutes(route('r', a, b, a));

  it('画面には1回だけ出し、動かしても消えない', () => {
    expect(routeEntries(routesOf(state, S)[0]!, sample.works).map((e) => e.work.id)).toEqual([a, b]);
    expect(order(moveRouteItem(state, S, 'r', b, 'up', sample.works))).toEqual([b, a, a]);
  });

  it('外すと、重なった分もまとめて外す', () => {
    expect(order(removeRouteItem(state, S, 'r', a))).toEqual([b]);
  });
});

describe('保存できない環境のルート編集', () => {
  it('画面の上では編集でき、保存できていないことを知らせる', () => {
    const store = createTrackerStore({
      storage: null,
      series: [seeded],
      getToday: () => '2026-12-23',
      random: () => 0.5,
    });
    store.start();
    const id = store.createRoute(S, '二つ目')!;
    store.addRouteItem(S, id, c);
    expect(order(store.getSnapshot().state, id)).toEqual([c]);
    expect(store.getSnapshot().problem).toBe('unavailable');
  });
});
