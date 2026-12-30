import type { Lane, Track } from '../lib/timeline';

const LABEL: Record<Lane, string> = {
  main: '本編',
  outside: '時間の外',
  other: '別の世界',
};

/** 線の色。文字の色として指定し、線と丸で共用する */
export const LANE_COLOR: Record<Lane, string> = {
  main: 'text-accent',
  outside: 'text-lane-outside',
  other: 'text-lane-other',
};

/** 隣の線との間隔と、左端から最初の線まで。どちらも 24px */
const GAP = 24;
export const laneX = (lanes: readonly Lane[], lane: Lane) =>
  GAP * (Math.max(0, lanes.indexOf(lane)) + 1);
export const laneWidth = (lanes: readonly Lane[]) => GAP * (lanes.length + 1);

// 別の世界どうしは同じ世界とは限らないので、破線でつなぐ
const lineStyle = (lane: Lane) => (lane === 'other' ? 'border-dashed' : 'border-solid');

/** 1行分の線。上下の行とつながって、路線図になる */
export function LaneLines({ lanes, track }: { lanes: readonly Lane[]; track: Track }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0">
      {/* 枝を先に描き、本編の線を手前に重ねる */}
      {track.fork && (
        <span
          data-fork
          className={`absolute top-0 -ml-px h-1/2 rounded-bl-3xl border-b-3 border-l-3 ${LANE_COLOR[track.lane]}`}
          style={{
            left: laneX(lanes, 'main'),
            width: laneX(lanes, track.lane) - laneX(lanes, 'main'),
          }}
        />
      )}
      {track.segments.map(({ lane, top, bottom }) => (
        <span
          key={lane}
          data-line={lane}
          className={`absolute -ml-px border-l-3 ${lineStyle(lane)} ${LANE_COLOR[lane]} ${
            top && bottom ? '-bottom-px top-0' : top ? 'top-0 h-1/2' : 'top-1/2 -bottom-px'
          }`}
          style={{ left: laneX(lanes, lane) }}
        />
      ))}
    </span>
  );
}

/** 線の色の見方 */
export function LaneLegend({ lanes }: { lanes: readonly Lane[] }) {
  return (
    <ul aria-label="線の見方" className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-2 text-xs font-bold">
      {lanes.map((lane) => (
        <li key={lane} className={`flex items-center gap-1.5 ${LANE_COLOR[lane]}`}>
          <span aria-hidden="true" className={`w-6 border-t-3 ${lineStyle(lane)}`} />
          {LABEL[lane]}
        </li>
      ))}
    </ul>
  );
}
