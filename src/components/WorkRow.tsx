import type { ReactNode } from 'react';
import { opensElsewhere } from '../lib/click';
import { yearOf } from '../lib/date';
import { formatHash } from '../lib/hashRoute';
import { titlesOf } from '../lib/lang';
import { isUnreleased } from '../lib/release';
import { isConcealed } from '../lib/spoiler';
import { isWatched } from '../lib/watched';
import type { WatchedMap, Work } from '../schema';
import { Badge } from './Badge';
import { CheckMark } from './CheckMark';
import { CANON_LABEL, OTHER_WORLD_LABEL } from './labels';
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
  /** 本編の線から外れた作品。右にずらす */
  branch?: boolean;
};

export function WorkRow(props: Props) {
  const { work, showCanon, position, extra, releasePosition, branch = false, ...context } = props;
  const lang = useLang();
  const watched = isWatched(context.watched, work.id);
  const concealed = isConcealed(context.watched, work.id, context.hideSpoilers);

  return (
    // 左の縦線で、チェックが上から下へ連なって見えるようにする
    <li
      data-branch={branch || undefined}
      className="relative flex items-stretch border-b border-line before:absolute before:inset-y-0 before:left-7 before:w-px before:bg-line"
    >
      {branch && (
        // 本編の線から、ずらしたチェックまでをつなぐ
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-7 w-4 border-t-2 border-dashed border-control"
        />
      )}
      <button
        type="button"
        aria-pressed={watched}
        aria-label={`視聴済み: ${titlesOf(work, lang).main}`}
        data-work-check={work.id}
        // キーボードで押したクリックは detail が 0
        onClick={(event) => context.onToggle(work.id, event.detail === 0)}
        // scroll-mt は、固定した見出しの下に隠れないための余白
        // ずらしても、元の位置を押せば外せるように、押せる範囲は左端から広げる
        className={`group relative flex scroll-mt-16 scroll-mb-28 shrink-0 items-center justify-center ${branch ? 'w-22 pl-8' : 'w-14'}`}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-control bg-bg text-transparent group-aria-pressed:border-accent group-aria-pressed:bg-accent group-aria-pressed:text-accent-ink">
          <CheckMark className="h-5 w-5" />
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
