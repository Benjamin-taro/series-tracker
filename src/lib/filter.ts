import type { Route, WatchedMap, Work, WorkType } from '../schema';
import type { Section } from './sort';
import { isWatched } from './watched';

/** 画面の種別フィルタ: 映画 / 実写ドラマ / アニメ / 特別編 */
export type TypeCategory = 'movie' | 'live' | 'animation' | 'special';

const CATEGORY_OF: Record<WorkType, TypeCategory> = {
  movie: 'movie',
  live_series: 'live',
  animated_series: 'animation',
  animated_movie: 'animation',
  special: 'special',
};

export type Filters = {
  unwatchedOnly: boolean;
  /** 空なら種別で絞らない */
  types: readonly TypeCategory[];
  mainOnly: boolean;
  routeOnly: boolean;
};

export const NO_FILTERS: Filters = {
  unwatchedOnly: false,
  types: [],
  mainOnly: false,
  routeOnly: false,
};

export type FilterContext = {
  watched: WatchedMap;
  routes: readonly Route[];
};

/** 4種類のフィルタをすべて満たすかどうかの判定を作る */
function matcher(filters: Filters, { watched, routes }: FilterContext): (work: Work) => boolean {
  const inRoutes = new Set(routes.flatMap((r) => r.items.map((item) => item.workId)));
  return (work) =>
    (!filters.unwatchedOnly || !isWatched(watched, work.id)) &&
    (filters.types.length === 0 || filters.types.includes(CATEGORY_OF[work.type])) &&
    (!filters.mainOnly || work.canon === 'main') &&
    (!filters.routeOnly || inRoutes.has(work.id));
}

export function filterWorks(
  works: readonly Work[],
  filters: Filters,
  context: FilterContext,
): Work[] {
  return works.filter(matcher(filters, context));
}

/** 区切りごとに絞り込み、空になった区切りは落とす */
export function filterSections(
  sections: readonly Section[],
  filters: Filters,
  context: FilterContext,
): Section[] {
  const matches = matcher(filters, context);
  return sections
    .map((section) => ({ ...section, works: section.works.filter(matches) }))
    .filter((section) => section.works.length > 0);
}
