import type { ReactNode } from 'react';
import { opensElsewhere } from '../lib/click';
import { yearOf } from '../lib/date';
import { formatHash } from '../lib/hashRoute';
import { titlesOf } from '../lib/lang';
import { isUnreleased } from '../lib/release';
import { isConcealed } from '../lib/spoiler';
import type { Lane, Track } from '../lib/timeline';
import { isWatched } from '../lib/watched';
import type { WatchedMap, Work } from '../schema';
import { Badge } from './Badge';
import { CheckMark } from './CheckMark';
import { CANON_LABEL, OTHER_WORLD_LABEL } from './labels';
import { LANE_COLOR, LaneLines, laneWidth, laneX } from './LaneMap';
import { TypeTag } from './TypeTag';
import { useLang } from './useLang';
import { MainTitle, SubTitle } from './WorkTitle';

export type RowContext = {
  seriesId: string;
  watched: WatchedMap;
  hideSpoilers: boolean;
  today: string;
  /** fromKeyboard は、キーボードで押したとき true */
  onToggle: (workId: string, fromKeyboard?: boolean) => void;
  onOpen: (workId: string) => void;
};

type Props = RowContext & {
  work: Work;
  /** 本編と混ざって並ぶときに、関連作と非正史を見分ける */
  showCanon: boolean;
  /** ルートか時系列での順番 */
  position?: number;
  /** ルートの任意の印とメモ */
  extra?: ReactNode;
  /** 公開順での順番。時系列順の画面でだけ出す */
  releasePosition?: number;
  /** 時系列順の路線図。なければ、左に細い線を1本だけ引く */
  map?: { lanes: readonly Lane[]; track: Track };
};

export function WorkRow(props: Props) {
  const { work, showCanon, position, extra, releasePosition, map, ...context } = props;
  const lang = useLang();
  const watched = isWatched(context.watched, work.id);
  const concealed = isConcealed(context.watched, work.id, context.hideSpoilers);

  return (
    // 左の縦線で、チェックが上から下へ連なって見えるようにする
    <li
      data-lane={map?.track.lane}
      className={`relative flex items-stretch border-b border-line ${map ? '' : 'before:absolute before:inset-y-0 before:left-7 before:w-px before:bg-line'}`}
    >
      {map && <LaneLines {...map} />}
      <button
        type="button"
        aria-pressed={watched}
        aria-label={`視聴済み: ${titlesOf(work, lang).main}`}
        data-work-check={work.id}
        // キーボードで押したクリックは detail が 0
        onClick={(event) => context.onToggle(work.id, event.detail === 0)}
        // scroll-mt は、固定した見出しの下に隠れないための余白
        // 観ると丸が別の線へ移る。元の位置でも押せるように、押せる範囲は線の場所の全体にする
        className="group relative flex w-14 scroll-mt-16 scroll-mb-28 shrink-0 items-center"
        style={map && { width: laneWidth(map.lanes) }}
      >
        {/* 線の位置は px なので、路線図では丸も px にする。文字を大きくしてもずれない */}
        <span
          className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-bg group-aria-pressed:border-current group-aria-pressed:bg-current ${map ? `h-[32px] w-[32px] ${LANE_COLOR[map.track.lane]}` : 'ml-3 h-8 w-8 text-accent'} ${watched ? '' : 'border-control'}`}
          style={map && { marginLeft: laneX(map.lanes, map.track.lane) - 16 }}
        >
          <CheckMark className={`${map ? 'h-[20px] w-[20px]' : 'h-5 w-5'} ${watched ? 'text-accent-ink' : 'invisible'}`} />
        </span>
      </button>
      <a
        href={formatHash({ seriesId: context.seriesId, workId: work.id })}
        data-work-link={work.id}
        onClick={(event) => {
          if (opensElsewhere(event)) return;
          event.preventDefault();
          context.onOpen(work.id);
        }}
        className="min-h-16 min-w-0 scroll-mt-16 scroll-mb-28 flex-1 py-2.5 pr-4 pl-1 hover:bg-surface"
      >
        <span className="block leading-snug font-bold [overflow-wrap:anywhere] [word-break:auto-phrase]">
          {position !== undefined && (
            <span className="mr-2 font-display text-lg tabular-nums">
              {position}
              <span className="sr-only">番目</span>
            </span>
          )}
          <MainTitle work={work} />
        </span>{' '}
        <SubTitle work={work} />
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <TypeTag type={work.type} />
          <span className="tabular-nums">{yearOf(work.releaseDate)}年公開</span>
          {releasePosition !== undefined && (
            <span className="tabular-nums">公開順では{releasePosition}番目</span>
          )}
          {!concealed && work.timeline && <span>作中 {work.timeline.label}</span>}
          {!concealed && work.otherWorld && <Badge>{OTHER_WORLD_LABEL}</Badge>}
          {isUnreleased(work, context.today) && <Badge>公開前</Badge>}
          {showCanon && work.canon !== 'main' && <Badge>{CANON_LABEL[work.canon]}</Badge>}
        </span>
        {extra}
      </a>
    </li>
  );
}
