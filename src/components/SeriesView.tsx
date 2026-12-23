import { useState } from 'react';
import {
  availableCategories,
  countWorks,
  filterSections,
  NO_FILTERS,
  type Filters,
} from '../lib/filter';
import { neighborAfterRemoval } from '../lib/focus';
import { arrangeWorks, type SortKey } from '../lib/sort';
import { isWatched } from '../lib/watched';
import type { Route, Series } from '../schema';
import { Toolbar } from './Toolbar';
import { useFocusAfterRemoval } from './useFocusAfterRemoval';
import { WorkList } from './WorkList';
import type { RowContext } from './WorkRow';

type Props = {
  series: Series;
  routes: readonly Route[];
  sortKey: SortKey;
  onSortChange: (sortKey: SortKey) => void;
  row: RowContext;
};

/** 1シリーズ分の一覧。フィルタはシリーズを切り替えると外れる */
export function SeriesView({ series, routes, sortKey, onSortChange, row }: Props) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const sections = filterSections(arrangeWorks(series, sortKey), filters, {
    watched: row.watched,
    routes,
  });
  const shownCount = countWorks(sections);
  const focusAfterRemoval = useFocusAfterRemoval();

  // 「未視聴のみ」でチェックすると行が消えるので、フォーカスの移り先を先に決める
  const onToggle = (workId: string, fromKeyboard = false) => {
    if (filters.unwatchedOnly && !isWatched(row.watched, workId)) {
      const ids = sections.flatMap((section) => section.works.map((w) => w.id));
      focusAfterRemoval(neighborAfterRemoval(ids, workId), fromKeyboard);
    }
    row.onToggle(workId);
  };

  return (
    <>
      <Toolbar
        groupingLabel={series.grouping.label}
        sortKey={sortKey}
        onSortChange={onSortChange}
        filters={filters}
        onFiltersChange={setFilters}
        categories={availableCategories(series.works)}
        hasExtras={series.works.some((w) => w.canon !== 'main')}
        hasRoutes={routes.length > 0}
        shownCount={shownCount}
        totalCount={series.works.length}
      />
      {row.hideSpoilers && (
        <p className="px-4 pb-1 text-xs text-muted">
          未視聴の作品では「{series.timelineLabel}」を隠しています。
        </p>
      )}
      {shownCount === 0 ? (
        <div className="px-4 py-12 text-center">
          <p>条件に合う作品はありません。</p>
          <button
            type="button"
            data-empty-reset
            onClick={() => setFilters(NO_FILTERS)}
            className="mt-4 min-h-11 rounded-lg border border-control bg-surface px-5 font-bold"
          >
            絞り込みを解除
          </button>
        </div>
      ) : (
        <WorkList sections={sections} allWorks={series.works} {...row} onToggle={onToggle} />
      )}
    </>
  );
}
