import { useEffect, useRef, useState } from 'react';
import { DetailSheet } from './components/DetailSheet';
import { Header } from './components/Header';
import { IssueList } from './components/IssueList';
import { SeriesView } from './components/SeriesView';
import { useHashRoute } from './components/useHashRoute';
import { useToday } from './components/useToday';
import { useTrackerState } from './components/useTrackerState';
import type { RowContext } from './components/WorkRow';
import { toLocalDate } from './lib/date';
import { loadSeries } from './lib/loadSeries';
import { seriesProgress } from './lib/progress';
import type { SortKey } from './lib/sort';
import { routesOf, watchedOf } from './lib/state';

const { series, issues } = loadSeries(
  import.meta.glob('./data/*.json', { eager: true, import: 'default' }),
);

const getToday = () => toLocalDate(new Date());

/** シートを閉じたら、開いたときの行にフォーカスを戻す */
function useReturnFocus(openWorkId: string | null) {
  const origin = useRef<string | null>(null);
  useEffect(() => {
    if (openWorkId !== null) {
      origin.current ??= openWorkId;
      return;
    }
    if (origin.current === null) return;
    const row = document.querySelector<HTMLElement>(`[data-work-link="${origin.current}"]`);
    // 絞り込みで行が消えていたら、一覧の先頭に移す
    (row ?? document.querySelector('main'))?.focus({ preventScroll: true });
    origin.current = null;
  }, [openWorkId]);
}

export default function App() {
  const { route, openWork, closeSheet, selectSeries } = useHashRoute(series);
  const { state, toggle } = useTrackerState(series, getToday);
  const [sortKey, setSortKey] = useState<SortKey>('release');
  useReturnFocus(route?.workId ?? null);
  const today = useToday(getToday);

  const current = series.find((s) => s.id === route?.seriesId);
  if (!current) {
    return (
      <main className="mx-auto max-w-xl">
        {issues.length > 0 ? (
          <IssueList issues={issues} />
        ) : (
          <p className="p-4">作品データはまだありません。</p>
        )}
      </main>
    );
  }

  const watched = watchedOf(state, current.id);
  const routes = routesOf(state, current.id);
  const row: RowContext = {
    seriesId: current.id,
    watched,
    hideSpoilers: state.settings.hideSpoilers,
    today,
    onToggle: (workId) => toggle(current.id, workId),
    onOpen: openWork,
  };
  const openedWork = current.works.find((w) => w.id === route?.workId);

  return (
    <div className="mx-auto max-w-xl pb-16">
      {issues.length > 0 && <IssueList issues={issues} />}
      <Header
        series={series}
        current={current}
        progress={seriesProgress(current.works, watched)}
        onSelect={selectSeries}
      />
      <main tabIndex={-1} className="outline-none">
        <SeriesView
          key={current.id}
          series={current}
          routes={routes}
          sortKey={sortKey}
          onSortChange={setSortKey}
          row={row}
        />
      </main>
      {openedWork && (
        <DetailSheet
          series={current}
          work={openedWork}
          routes={routes}
          row={row}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
