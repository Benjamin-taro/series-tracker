import type { WatchedMap } from '../schema';

export function isWatched(watched: WatchedMap, workId: string): boolean {
  return Object.hasOwn(watched, workId);
}
