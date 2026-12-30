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

/** 路線図の線。本編、時間の外、別の世界 (D-029) */
export type Lane = 'main' | 'outside' | 'other';

type View = { watched: WatchedMap; hideSpoilers: boolean };

const trueLane = (work: Work): Lane =>
  work.timeline?.outOfTime ? 'outside' : work.otherWorld ? 'other' : 'main';

/**
 * 作品を置く線。舞台が先の展開にかかわるので、ネタバレを隠すときは、観るまで本編の線に置く。
 */
export function laneOf(work: Work, { watched, hideSpoilers }: View): Lane {
  return isConcealed(watched, work.id, hideSpoilers) ? 'main' : trueLane(work);
}

/** シリーズで使う線を左から順に。観ても幅が変わらないように、視聴の記録では決めない */
export function lanesOf(works: readonly Work[]): Lane[] {
  const used = new Set(works.map(trueLane));
  return (['main', 'outside', 'other'] as const).filter((lane) => lane === 'main' || used.has(lane));
}

export type Segment = { lane: Lane; top: boolean; bottom: boolean };

/** 1行分の線の描き方 */
export type Track = {
  /** 作品の丸を置く線 */
  lane: Lane;
  /** この行を通る線。top は行の上端から中央、bottom は中央から下端 */
  segments: Segment[];
  /** 本編の線から、この作品へ枝を出す */
  fork: boolean;
};

/**
 * 並んでいる作品に線を割り当てる。shown は画面に出す順。
 * 時系列に置けない作品（timeline が null）の所には、本編の線を引かず、枝も出さない。
 */
export function trackRows(shown: readonly Work[], view: View): Track[] {
  const lanes = shown.map((work) => laneOf(work, view));
  const lastPlaced = shown.map((work) => work.timeline !== null).lastIndexOf(true);

  return shown.map((work, i) => {
    const lane = lanes[i] ?? 'main';
    const segments: Segment[] = [{ lane: 'main', top: i <= lastPlaced, bottom: i < lastPlaced }];
    for (const other of ['outside', 'other'] as const) {
      const first = lanes.indexOf(other);
      const last = lanes.lastIndexOf(other);
      if (first === -1) continue;
      segments.push({ lane: other, top: first < i && i <= last, bottom: first <= i && i < last });
    }
    return {
      lane,
      segments: segments.filter(({ top, bottom }) => top || bottom),
      fork: lane !== 'main' && work.timeline !== null && lanes[i - 1] !== lane,
    };
  });
}
