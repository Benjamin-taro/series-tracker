import { useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { IssueList } from './components/IssueList';
import { SeriesView, type ViewMode } from './components/SeriesView';
import { SettingsSheet } from './components/SettingsSheet';
import { ProblemNotice, RecoveryNotice } from './components/StorageNotice';
import { LangContext, useLangSetting } from './components/useLang';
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

/** 設定を閉じたら、開いたボタンにフォーカスを戻す */
function useReturnFocusToSettings(open: boolean) {
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) {
      document.querySelector<HTMLElement>('[data-settings-button]')?.focus({ preventScroll: true });
    }
    wasOpen.current = open;
  }, [open]);
}

export default function App() {
  const { route, openWork, closeSheet, selectSeries, settingsOpen, openSettings, closeSettings } =
    useHashRoute(series);
  const { state, problem, recovery, generation, store } = useTrackerState(series, getToday);
  const { lang, setLang } = useLangSetting();
  const [sortKey, setSortKey] = useState<SortKey>('release');
  // URL にも保存にも入れない。開き直すと一覧から始まる
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  useReturnFocus(route?.workId ?? null);
  useReturnFocusToSettings(settingsOpen);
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
    onToggle: (workId) => store.toggle(current.id, workId),
    onOpen: openWork,
  };

  const recoveryNotice = (
    <RecoveryNotice recovery={recovery} onDismiss={store.dismissRecovery} />
  );
  const problemNotice = <ProblemNotice problem={problem} />;

  return (
    <LangContext value={lang}>
      <div className="mx-auto max-w-xl pb-14">
        {issues.length > 0 && <IssueList issues={issues} />}
        <Header
          series={series}
          current={current}
          progress={seriesProgress(current.works, watched)}
          onSelect={selectSeries}
          onOpenSettings={openSettings}
        />
        <main tabIndex={-1} className="outline-none">
          <SeriesView
            key={current.id}
            series={current}
            routes={routes}
            store={store}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            sortKey={sortKey}
            onSortChange={setSortKey}
            row={row}
            openedWorkId={route?.workId ?? null}
            onCloseSheet={closeSheet}
            settingsOpen={settingsOpen}
            generation={generation}
            onToggle={(workId) => store.toggle(current.id, workId)}
            onUndo={(workId, written) => store.undoCheck(current.id, workId, written)}
            notice={
              <>
                {recoveryNotice}
                {problemNotice}
              </>
            }
            sheetWarning={problemNotice}
          />
        </main>
        {settingsOpen && (
          <SettingsSheet
            series={series}
            state={state}
            store={store}
            getToday={getToday}
            lang={lang}
            onLangChange={setLang}
            notice={
              <>
                {recoveryNotice}
                {problemNotice}
              </>
            }
            onClose={closeSettings}
          />
        )}
      </div>
    </LangContext>
  );
}
