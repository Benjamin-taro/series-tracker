import type { WatchedMap } from '../schema';
import { isWatched } from './watched';

/** ネタバレになりうる情報を隠すかどうか。隠すのは未視聴の作品だけ (D-010) */
export function isConcealed(watched: WatchedMap, workId: string, hideSpoilers: boolean): boolean {
  return hideSpoilers && !isWatched(watched, workId);
}
