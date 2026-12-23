import type { Route, SavedState, Series, WatchedEntry, WatchedMap } from '../schema';

/**
 * まだ初期値を流し込んでいないシリーズ（seeded にないもの）にだけ defaults を入れる。
 * すでにある記録と、series にないシリーズの記録には触れない。足すものがなければ同じ state を返す。
 */
export function seedState(state: SavedState, series: readonly Series[]): SavedState {
  const fresh = series.filter((s) => !state.seeded.includes(s.id));
  if (fresh.length === 0) return state;

  const watched = { ...state.watched };
  const routes = { ...state.routes };
  for (const s of fresh) {
    if (!Object.hasOwn(watched, s.id)) {
      // 観た日はわからないので null
      watched[s.id] = Object.fromEntries(s.defaults.watched.map((id) => [id, { at: null }]));
    }
    if (!Object.hasOwn(routes, s.id)) routes[s.id] = s.defaults.routes;
  }
  return { ...state, watched, routes, seeded: [...state.seeded, ...fresh.map((s) => s.id)] };
}

/** データの defaults から最初の状態を作る */
export function createInitialState(series: readonly Series[]): SavedState {
  const empty: SavedState = {
    version: 1,
    watched: {},
    routes: {},
    seeded: [],
    settings: { hideSpoilers: true },
  };
  return seedState(empty, series);
}

// "constructor" も id として正しいので、継承したプロパティを拾わないようにする
export function watchedOf(state: SavedState, seriesId: string): WatchedMap {
  return (Object.hasOwn(state.watched, seriesId) && state.watched[seriesId]) || {};
}

export function routesOf(state: SavedState, seriesId: string): Route[] {
  return (Object.hasOwn(state.routes, seriesId) && state.routes[seriesId]) || [];
}

export function entryOf(state: SavedState, seriesId: string, workId: string): WatchedEntry | null {
  const watched = watchedOf(state, seriesId);
  return (Object.hasOwn(watched, workId) && watched[workId]) || null;
}

/** 1作品の記録を entry にする。null なら未視聴にする。元の状態は書き換えない */
export function setWatched(
  state: SavedState,
  seriesId: string,
  workId: string,
  entry: WatchedEntry | null,
): SavedState {
  const others = Object.entries(watchedOf(state, seriesId)).filter(([id]) => id !== workId);
  const next = Object.fromEntries(entry ? [...others, [workId, entry]] : others);
  return { ...state, watched: { ...state.watched, [seriesId]: next } };
}
