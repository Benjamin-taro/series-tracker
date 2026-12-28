// ルートの表示と編集（ARCHITECTURE §4.4）。
// 編集は「状態全体の置き換え」ではなく操作として書く。保存先を読み直した状態にのせるので、
// 対象のルートや作品が別のタブで消えていたら、同じ状態をそのまま返す。
import type { Route, RouteItem, SavedState, Work } from '../schema';
import { routesOf } from './state';

export type RouteEntry = { item: RouteItem; work: Work };
export type Direction = 'up' | 'down';

/** 画面に出す項目。データにない作品は飛ばし、同じ作品が2回あれば最初だけにする */
export function routeEntries(route: Route, works: readonly Work[]): RouteEntry[] {
  const byId = new Map(works.map((w) => [w.id, w]));
  const seen = new Set<string>();
  return route.items.flatMap((item) => {
    const work = byId.get(item.workId);
    if (!work || seen.has(item.workId)) return [];
    seen.add(item.workId);
    return [{ item, work }];
  });
}

// 大文字と小文字、全角と半角、ひらがなとカタカナ、記号と空白の違いは無視して探す
const searchKey = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, '')
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** 追加の候補。もうルートにある作品は出さず、邦題か英語の題名で探す */
export function addCandidates(works: readonly Work[], route: Route, query: string): Work[] {
  const taken = new Set(route.items.map((item) => item.workId));
  const key = searchKey(query);
  return works.filter(
    (w) =>
      !taken.has(w.id) && [w.titleJa, w.titleOriginal].some((title) => searchKey(title).includes(key)),
  );
}

/** 新しいルートの id の元。重なりは createRoute で避ける */
export function routeIdSeed(random: () => number): string {
  const n = Math.floor(random() * 36 ** 8);
  return `route-${n.toString(36).padStart(8, '0')}`;
}

/** taken にない id にする */
export function uniqueRouteId(seed: string, taken: readonly string[]): string {
  let id = seed;
  for (let n = 2; taken.includes(id); n++) id = `${seed}-${n}`;
  return id;
}

const withRoutes = (state: SavedState, seriesId: string, routes: Route[]): SavedState => ({
  ...state,
  routes: { ...state.routes, [seriesId]: routes },
});

/** 末尾にルートを足す。名前が空か、id が重なるときは何もしない */
export function createRoute(
  state: SavedState,
  seriesId: string,
  id: string,
  name: string,
): SavedState {
  const routes = routesOf(state, seriesId);
  const trimmed = name.trim();
  if (trimmed === '' || routes.some((r) => r.id === id)) return state;
  return withRoutes(state, seriesId, [...routes, { id, name: trimmed, items: [] }]);
}

/** 1つのルートを change の結果にする。ルートがないか、変化がなければ同じ state */
function updateRoute(
  state: SavedState,
  seriesId: string,
  routeId: string,
  change: (route: Route) => Route,
): SavedState {
  const routes = routesOf(state, seriesId);
  const next = routes.map((r) => (r.id === routeId ? change(r) : r));
  return next.every((r, i) => r === routes[i]) ? state : withRoutes(state, seriesId, next);
}

export function renameRoute(
  state: SavedState,
  seriesId: string,
  routeId: string,
  name: string,
): SavedState {
  const trimmed = name.trim();
  if (trimmed === '') return state;
  return updateRoute(state, seriesId, routeId, (route) =>
    route.name === trimmed ? route : { ...route, name: trimmed },
  );
}

export function deleteRoute(state: SavedState, seriesId: string, routeId: string): SavedState {
  const routes = routesOf(state, seriesId);
  const next = routes.filter((r) => r.id !== routeId);
  return next.length === routes.length ? state : withRoutes(state, seriesId, next);
}

/** 末尾に作品を足す。もう入っていれば何もしない */
export function addRouteItem(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
): SavedState {
  return updateRoute(state, seriesId, routeId, (route) =>
    route.items.some((item) => item.workId === workId)
      ? route
      : { ...route, items: [...route.items, { workId }] },
  );
}

export function removeRouteItem(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
): SavedState {
  return updateRoute(state, seriesId, routeId, (route) => {
    const items = route.items.filter((item) => item.workId !== workId);
    return items.length === route.items.length ? route : { ...route, items };
  });
}

/**
 * 見えている作品どうしで、1つ上か下と入れ替える。
 * データにない作品は、元の位置に残す。端では何もしない。
 */
export function moveRouteItem(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
  direction: Direction,
  works: readonly Work[],
): SavedState {
  return updateRoute(state, seriesId, routeId, (route) => {
    const visible = routeEntries(route, works).map((entry) => entry.item);
    const from = visible.findIndex((item) => item.workId === workId);
    const moved = visible[from];
    const other = visible[from + (direction === 'up' ? -1 : 1)];
    if (!moved || !other) return route;
    const items = route.items.map((item) =>
      item === moved ? other : item === other ? moved : item,
    );
    return { ...route, items };
  });
}

function updateItem(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
  change: (item: RouteItem) => RouteItem,
): SavedState {
  return updateRoute(state, seriesId, routeId, (route) => {
    const items = route.items.map((item) => (item.workId === workId ? change(item) : item));
    return items.every((item, i) => item === route.items[i]) ? route : { ...route, items };
  });
}

/** 任意でないときは optional の項目ごと消す */
export function setItemOptional(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
  optional: boolean,
): SavedState {
  return updateItem(state, seriesId, routeId, workId, (item) => {
    if ((item.optional ?? false) === optional) return item;
    const { optional: _, ...rest } = item;
    return optional ? { ...rest, optional } : rest;
  });
}

/** メモを空にしたら note の項目ごと消す */
export function setItemNote(
  state: SavedState,
  seriesId: string,
  routeId: string,
  workId: string,
  note: string,
): SavedState {
  const trimmed = note.trim();
  return updateItem(state, seriesId, routeId, workId, (item) => {
    if ((item.note ?? '') === trimmed) return item;
    const { note: _, ...rest } = item;
    return trimmed === '' ? rest : { ...rest, note: trimmed };
  });
}
