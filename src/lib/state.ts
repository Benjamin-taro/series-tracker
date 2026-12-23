import type { Route, SavedState, Series, WatchedMap } from '../schema';

/** データの defaults から最初の状態を作る。観た日はわからないので null */
export function createInitialState(series: readonly Series[]): SavedState {
  return {
    version: 1,
    watched: Object.fromEntries(
      series.map((s) => [
        s.id,
        Object.fromEntries(s.defaults.watched.map((id) => [id, { at: null }])),
      ]),
    ),
    routes: Object.fromEntries(series.map((s) => [s.id, s.defaults.routes])),
    seeded: series.map((s) => s.id),
    settings: { hideSpoilers: true },
  };
}

export function watchedOf(state: SavedState, seriesId: string): WatchedMap {
  return state.watched[seriesId] ?? {};
}

export function routesOf(state: SavedState, seriesId: string): Route[] {
  return state.routes[seriesId] ?? [];
}

/**
 * 視聴済みを切り替える。元の状態は書き換えない。
 * @param today 端末の日付 (YYYY-MM-DD)
 */
export function toggleWatched(
  state: SavedState,
  seriesId: string,
  workId: string,
  today: string,
): SavedState {
  const { [workId]: current, ...others } = watchedOf(state, seriesId);
  const next = current ? others : { ...others, [workId]: { at: today } };
  return { ...state, watched: { ...state.watched, [seriesId]: next } };
}
