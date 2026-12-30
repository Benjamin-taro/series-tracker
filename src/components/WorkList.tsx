import { Fragment, type ReactNode } from 'react';
import { boxProgress, groupProgress, type Progress } from '../lib/progress';
import type { Section } from '../lib/sort';
import { lanesOf, timelinePlaces, trackRows } from '../lib/timeline';
import type { Work } from '../schema';
import { CANON_LABEL } from './labels';
import { LaneLegend } from './LaneMap';
import { WorkRow, type RowContext } from './WorkRow';

type Props = RowContext & {
  sections: readonly Section[];
  /** 見出しの進捗は、絞り込む前の全作品から出す */
  allWorks: readonly Work[];
  /** 指定した作品の行の前か後ろに差し込むもの（取り消しボタン） */
  inset?: { workId: string; place: 'before' | 'after'; node: ReactNode };
};

function headingOf(
  section: Section,
  allWorks: readonly Work[],
  context: RowContext,
): { title: string; progress: Progress } | null {
  switch (section.kind) {
    case 'group':
      return {
        title: section.group.label,
        progress: groupProgress(allWorks, section.group.id, context.watched),
      };
    case 'related':
    case 'non_canon':
      return {
        title: CANON_LABEL[section.kind],
        progress: boxProgress(allWorks, section.kind, context.watched),
      };
    case 'ungrouped':
    case 'main':
    case 'timeline':
      return null;
  }
}

const parentOf = (section: Section | undefined) =>
  section?.kind === 'group' ? section.parent : null;

export function WorkList({ sections, allWorks, inset, ...context }: Props) {
  return sections.map((section, index) => {
    const heading = headingOf(section, allWorks, context);
    const parent = parentOf(section);
    const startsParent = parent !== null && parent.id !== parentOf(sections[index - 1])?.id;
    // 絞り込んでも番号は変えない
    const places = section.kind === 'timeline' ? timelinePlaces(allWorks) : null;
    const lanes = places ? lanesOf(allWorks) : [];
    // 線が1本だけのシリーズは、ほかの画面と同じ見た目にする
    const tracks = lanes.length > 1 ? trackRows(section.works, context) : null;
    const key = section.kind === 'group' ? `group:${section.group.id}` : section.kind;

    return (
      <section key={key}>
        {startsParent && (
          <h2 className="px-4 pt-8 pb-1 font-display text-xl font-bold">{parent.label}</h2>
        )}
        {heading && (
          <h3 className="sticky top-0 z-10 mt-4 flex items-baseline justify-between gap-3 border-b-2 border-ink bg-bg px-4 py-2 font-display text-lg font-bold">
            {heading.title}
            <span className="shrink-0 text-base tabular-nums">
              <span className="sr-only">視聴済み </span>
              {heading.progress.done} / {heading.progress.total}
            </span>
          </h3>
        )}
        {places && places.size > 0 && (
          <p className="px-4 pt-1 pb-2 text-xs text-muted">
            題名の前の数字は、作中の時系列での順番です。公開順の番号と同じく、
            {places.size}件の中で数えています。
            {places.size < allWorks.length && '時系列に置けない作品は、番号なしで末尾に並べます。'}
            {tracks && context.hideSpoilers && '番号のある未視聴の作品は、どれも本編の線に置いています。'}
          </p>
        )}
        {tracks && <LaneLegend lanes={lanes} />}
        <ul>
          {section.works.map((work, i) => (
            <Fragment key={work.id}>
              {inset?.workId === work.id && inset.place === 'before' && <li>{inset.node}</li>}
              <WorkRow
                work={work}
                showCanon={section.kind === 'timeline'}
                position={places?.get(work.id)?.timeline}
                releasePosition={places?.get(work.id)?.release}
                map={tracks?.[i] && { lanes, track: tracks[i] }}
                {...context}
              />
              {inset?.workId === work.id && inset.place === 'after' && <li>{inset.node}</li>}
            </Fragment>
          ))}
        </ul>
      </section>
    );
  });
}
