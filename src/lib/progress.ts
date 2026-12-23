import type { Route, WatchedMap, Work } from '../schema';
import { isWatched } from './watched';

export type Progress = { done: number; total: number };

function count(ids: readonly string[], watched: WatchedMap): Progress {
  return { done: ids.filter((id) => isWatched(watched, id)).length, total: ids.length };
}

const idsWhere = (works: readonly Work[], keep: (work: Work) => boolean) =>
  works.filter(keep).map((w) => w.id);

/** シリーズ全体。分母は本編（未公開も含む） */
export function seriesProgress(works: readonly Work[], watched: WatchedMap): Progress {
  return count(
    idsWhere(works, (w) => w.canon === 'main'),
    watched,
  );
}

/** グループ（フェーズ・時代区分）。分母はそのグループの本編 */
export function groupProgress(
  works: readonly Work[],
  groupId: string,
  watched: WatchedMap,
): Progress {
  return count(
    idsWhere(works, (w) => w.canon === 'main' && w.group === groupId),
    watched,
  );
}

/** 関連作の枠、非正史の枠 */
export function boxProgress(
  works: readonly Work[],
  canon: 'related' | 'non_canon',
  watched: WatchedMap,
): Progress {
  return count(
    idsWhere(works, (w) => w.canon === canon),
    watched,
  );
}

/**
 * ルート。任意の項目は分母にも分子にも入れない。
 * 作品データにない id は無視し、同じ作品が2回あっても1件と数える。
 */
export function routeProgress(
  route: Route,
  works: readonly Work[],
  watched: WatchedMap,
): Progress {
  const known = new Set(works.map((w) => w.id));
  const required = route.items
    .filter((item) => !item.optional && known.has(item.workId))
    .map((item) => item.workId);
  return count([...new Set(required)], watched);
}
