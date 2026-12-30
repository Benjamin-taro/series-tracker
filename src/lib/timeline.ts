// 時系列順の画面で、公開順とのずれと枝分かれを見せるための判断（D-028）
import type { WatchedMap, Work } from '../schema';
import { sortByRelease, sortByTimeline } from './sort';
import { isConcealed } from './spoiler';

export type TimelinePlace = {
  /** 作中の時系列で何番目か */
  timeline: number;
  /** 同じ作品を公開順に並べると何番目か */
  release: number;
};

/** 時系列に置いた作品どうしで数える。timeline が null の作品は番号を持たない */
export function timelinePlaces(works: readonly Work[]): Map<string, TimelinePlace> {
  const placed = works.filter((work) => work.timeline !== null);
  const release = new Map(sortByRelease(placed).map((work, i) => [work.id, i + 1]));
  return new Map(
    sortByTimeline(placed).map((work, i) => [
      work.id,
      { timeline: i + 1, release: release.get(work.id) ?? i + 1 },
    ]),
  );
}

/**
 * 本編の線から外れた作品か。別の世界か、時間の外が舞台のもの。
 * 舞台が先の展開にかかわるので、ネタバレを隠すときは、観るまで外れていることを返さない。
 */
export function branchesOff(
  work: Work,
  { watched, hideSpoilers }: { watched: WatchedMap; hideSpoilers: boolean },
): boolean {
  if (isConcealed(watched, work.id, hideSpoilers)) return false;
  return work.otherWorld || (work.timeline?.outOfTime ?? false);
}
