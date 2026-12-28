import { useRef, useState, type ReactNode } from 'react';
import {
  availableCategories,
  countWorks,
  filterSections,
  NO_FILTERS,
  type Filters,
} from '../lib/filter';
import { neighborAfterRemoval } from '../lib/focus';
import { titlesOf } from '../lib/lang';
import { arrangeWorks, type SortKey } from '../lib/sort';
import type { TrackerStore } from '../lib/store';
import { nextUndo, stillStands, type UndoSpot } from '../lib/undo';
import { isWatched } from '../lib/watched';
import type { Route, Series, WatchedEntry } from '../schema';
import { CharacterView } from './CharacterView';
import { DetailSheet } from './DetailSheet';
import { RouteView } from './RouteView';
import { Toolbar } from './Toolbar';
import { UndoToast } from './UndoToast';
import { useFocusAfterRemoval } from './useFocusAfterRemoval';
import { useLang } from './useLang';
import { useUndo } from './useUndo';
import { WorkList } from './WorkList';
import type { RowContext } from './WorkRow';

export type ViewMode = 'list' | 'route' | 'characters';

const VIEWS: { mode: ViewMode; label: string }[] = [
  { mode: 'list', label: '一覧' },
  { mode: 'route', label: 'ルート' },
  { mode: 'characters', label: '人物' },
];

const ignore = () => {};

type Props = {
  series: Series;
  routes: readonly Route[];
  store: TrackerStore;
  viewMode: ViewMode;
  onViewModeChange: (viewMode: ViewMode) => void;
  sortKey: SortKey;
  onSortChange: (sortKey: SortKey) => void;
  row: RowContext;
  /** 詳細を開いている作品。一覧だけなら null */
  openedWorkId: string | null;
  onCloseSheet: () => void;
  /** 設定画面を開いている間は、取り消しボタンを出さない */
  settingsOpen: boolean;
  generation: number;
  /** チェックを切り替え、書いた記録を返す */
  onToggle: (workId: string) => WatchedEntry | null;
  onUndo: (workId: string, written: WatchedEntry) => void;
  /** 画面の下に出す知らせ */
  notice: ReactNode;
  sheetWarning: ReactNode;
};

/** 1シリーズ分の一覧、ルート、人物、詳細。フィルタはシリーズを切り替えると外れる */
export function SeriesView(props: Props) {
  const { series, routes, sortKey, onSortChange, row, generation, viewMode } = props;
  const openedWork = series.works.find((w) => w.id === props.openedWorkId);
  // シートを閉じるとフォーカスは、前提作品をたどる前に最初に開いた行へ戻る（App の useReturnFocus）
  const sheetOrigin = useRef<string | null>(null);
  if (props.openedWorkId === null) sheetOrigin.current = null;
  else sheetOrigin.current ??= props.openedWorkId;
  const { undo, setUndo, shown, setHovered, setFocused } = useUndo(
    openedWork !== undefined,
    props.settingsOpen,
    (pending) => stillStands(pending, row.watched, generation),
  );
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // ルートがなくなると切り替えが画面から消えるので、「ルート内のみ」は外す
  if (routes.length === 0 && filters.routeOnly) setFilters({ ...filters, routeOnly: false });
  // 一覧とルートを行き来しても、選んだルートは残す
  const [routeId, setRouteId] = useState<string | null>(null);
  const sections = filterSections(arrangeWorks(series, sortKey), filters, {
    watched: row.watched,
    routes,
  });
  const shownCount = countWorks(sections);
  const focusAfterRemoval = useFocusAfterRemoval();

  // 「未視聴のみ」でチェックすると行が消える。取り消せるようにする
  const toggle = (workId: string, fromSheet: boolean, fromKeyboard: boolean) => {
    const marking = !isWatched(row.watched, workId);
    const ids = sections.flatMap((section) => section.works.map((w) => w.id));
    const removesRow =
      viewMode === 'list' && marking && filters.unwatchedOnly && ids.includes(workId);
    const written = props.onToggle(workId);
    const neighbor = removesRow ? neighborAfterRemoval(ids, workId) : null;
    // シートでのチェックは、閉じたあとにフォーカスが戻る行から届く位置に置く
    const spot: UndoSpot | undefined = fromSheet
      ? sheetOrigin.current === null
        ? undefined
        : { after: sheetOrigin.current }
      : neighbor === null
        ? undefined
        : { before: neighbor };
    setUndo((current) =>
      nextUndo(current, {
        workId,
        written,
        generation,
        fromSheet,
        removesRow,
        fromKeyboard,
        spot,
      }),
    );
    return { removesRow, neighbor };
  };

  // 一覧でのチェックは、消える行の代わりのフォーカス先を決める
  const onToggle = (workId: string, fromKeyboard = false) => {
    const { removesRow, neighbor } = toggle(workId, false, fromKeyboard);
    if (removesRow) focusAfterRemoval(neighbor, fromKeyboard);
  };

  // ルートと人物の画面では、チェックしても行は消えない
  const toggleOnRoute = (workId: string) => {
    const written = props.onToggle(workId);
    setUndo((current) =>
      nextUndo(current, { workId, written, generation, fromSheet: false, removesRow: false }),
    );
  };

  const undoWork = shown ? series.works.find((w) => w.id === undo?.workId) : undefined;
  const lang = useLang();
  const undoTitle = undoWork ? titlesOf(undoWork, lang).main : '';
  const spot = undo?.spot;
  const anchor = !spot
    ? null
    : 'after' in spot
      ? { workId: spot.after, place: 'after' as const }
      : { workId: spot.before, place: 'before' as const };
  const anchorShown =
    viewMode === 'list' &&
    anchor !== null &&
    sections.some((section) => section.works.some((w) => w.id === anchor.workId));
  // 行が出ていないとき、シートからのチェックは本文の先頭（フォーカスの戻り先）の次に置く
  const placed = anchorShown ? 'row' : anchor?.place === 'after' ? 'top' : 'end';

  const toast = undo && undoWork && (
    <UndoToast
      key={undo.workId}
      title={undoTitle}
      onHover={setHovered}
      onFocusChange={setFocused}
      onUndo={(fromKeyboard) => {
        focusAfterRemoval(undo.workId, fromKeyboard);
        props.onUndo(undo.workId, undo.written);
        setUndo(null);
      }}
    />
  );
  // 末尾以外に置くときも、見た目は画面の下に固定する
  const floating = toast && (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl px-[12px] pb-[max(0.5rem,env(safe-area-inset-bottom))] *:pointer-events-auto">
      {toast}
    </div>
  );

  return (
    <>
      {placed === 'top' && floating}
      {/* 文字を大きくしても3つの名前が1行に収まるように、大きさは画面の幅で抑える */}
      <div role="group" aria-label="表示" className="mx-[16px] mt-3 grid grid-cols-3 border-b border-line">
        {VIEWS.map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            aria-pressed={viewMode === mode}
            onClick={() => props.onViewModeChange(mode)}
            className="-mb-px min-h-11 border-b-4 border-transparent font-display text-[min(1.125rem,7.5vw)] font-bold text-muted aria-pressed:border-ink aria-pressed:text-ink"
          >
            {label}
          </button>
        ))}
      </div>
      {viewMode === 'list' && (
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
      )}
      {/* 人物の画面は、作品の行があるときだけ自分で出す */}
      {row.hideSpoilers && viewMode !== 'characters' && (
        <p className="px-4 pt-2 pb-1 text-xs text-muted">
          未視聴の作品では「{series.timelineLabel}」を隠しています。
        </p>
      )}
      {viewMode === 'characters' ? (
        <CharacterView
          series={series}
          generation={generation}
          row={{ ...row, onToggle: toggleOnRoute }}
        />
      ) : viewMode === 'route' ? (
        <RouteView
          series={series}
          routes={routes}
          selectedId={routeId}
          onSelect={setRouteId}
          store={props.store}
          row={{ ...row, onToggle: toggleOnRoute }}
        />
      ) : shownCount === 0 ? (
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
        <WorkList
          sections={sections}
          allWorks={series.works}
          inset={anchorShown ? { ...anchor, node: floating } : undefined}
          {...row}
          onToggle={onToggle}
        />
      )}

      {/* 画面の下に貼り付く。ページの末尾では場所を取るので、最後の行は隠れない */}
      <div className="pointer-events-none sticky bottom-0 z-20 px-[12px] pb-[max(0.5rem,env(safe-area-inset-bottom))] *:pointer-events-auto">
        {props.notice}
        {placed === 'end'
          ? toast
          : undoWork && (
              // 固定したボタンの下に行が隠れないように、同じ高さの場所を空けておく
              <div aria-hidden="true" className="invisible">
                <UndoToast
                  title={undoTitle}
                  onHover={ignore}
                  onFocusChange={ignore}
                  onUndo={ignore}
                />
              </div>
            )}
        {/* 置き場所が動くので、読み上げる文はここに常に置いた枠から伝える */}
        <p role="status" className="sr-only">
          {undoWork ? `『${undoTitle}』を視聴済みにしました` : ''}
        </p>
      </div>

      {openedWork && (
        <DetailSheet
          series={series}
          work={openedWork}
          routes={routes}
          row={{
            ...row,
            onToggle: (workId, fromKeyboard = false) => void toggle(workId, true, fromKeyboard),
          }}
          warning={props.sheetWarning}
          onClose={props.onCloseSheet}
        />
      )}
    </>
  );
}
