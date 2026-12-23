import { useEffect, useRef, useState } from 'react';
import { routeProgress } from '../lib/progress';
import { routeEntries } from '../lib/routes';
import type { TrackerStore } from '../lib/store';
import type { Route, Series } from '../schema';
import { BUTTON, PRIMARY } from './buttonStyles';
import { NewRoute, RouteEditor } from './RouteEditor';
import { WorkRow, type RowContext } from './WorkRow';

const LOST_ROUTE = '編集していたルートがなくなったので、編集を閉じました。';

type Props = {
  series: Series;
  routes: readonly Route[];
  selectedId: string | null;
  onSelect: (routeId: string) => void;
  store: TrackerStore;
  row: RowContext;
};

/** ルートの表示。編集の部品は「編集」を押したときだけ出す */
export function RouteView({ series, routes, selectedId, onSelect, store, row }: Props) {
  // target は編集を始めたルートの id。ルートがない状態で編集を開いたら null
  const [edit, setEdit] = useState<{ target: string | null } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [lostNotice, setLostNotice] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const focusCreate = useRef(false);
  // 別のタブや読み込みで対象が消えた。別のルートの編集には切り替えない
  const lost = edit !== null && edit.target !== null && !routes.some((r) => r.id === edit.target);
  const editing = edit !== null && !lost;
  const wantedId = editing ? (edit.target ?? selectedId) : selectedId;
  const route = routes.find((r) => r.id === wantedId) ?? routes[0];
  const entries = route ? routeEntries(route, series.works) : [];
  const progress = route ? routeProgress(route, series.works, row.watched) : null;

  useEffect(() => {
    if (!lost) return;
    setEdit(null);
    setLostNotice(true);
    setAnnouncement(LOST_ROUTE);
    // 編集の部品ごとフォーカスが消えたときだけ移す。設定画面などからは奪わない
    if (document.activeElement === document.body) focusCreate.current = true;
  }, [lost]);

  // 「編集」も「ルートを作る」も、描き直したあとでないと押せる形にならない
  useEffect(() => {
    if (!focusCreate.current || lost || editing) return;
    focusCreate.current = false;
    (createRef.current ?? editRef.current)?.focus();
  });

  const startEditing = () => {
    setEdit({ target: route?.id ?? null });
    setLostNotice(false);
    setAnnouncement('');
  };

  const create = (name: string) => {
    const id = store.createRoute(series.id, name);
    if (id === null) return;
    onSelect(id);
    setEdit({ target: id });
    setAnnouncement(`ルート「${name.trim()}」を作りました。`);
  };

  return (
    <div className="px-4 pt-3 pb-4">
      {routes.length > 1 && (
        <div role="group" aria-label="ルートを選ぶ" className="mb-3 flex flex-wrap gap-2">
          {routes.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === route?.id}
              onClick={() => {
                onSelect(r.id);
                setLostNotice(false);
                if (editing) setEdit({ target: r.id });
              }}
              className="min-h-11 max-w-full rounded-2xl border border-control px-4 py-1 text-sm font-bold [overflow-wrap:anywhere] aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
            >
              {/* 長い名前は2行で省略する。全文は下の見出しに出る */}
              <span className="line-clamp-2">{r.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 flex-1 self-center font-display text-xl font-bold [overflow-wrap:anywhere]">
          {route ? route.name : 'ルート'}
        </h2>
        {(route || editing) && (
          <button
            ref={editRef}
            type="button"
            onClick={() => {
              if (!editing) return startEditing();
              setEdit(null);
              setAnnouncement('');
              // ルートがなければ、このボタンは消える
              if (!route) focusCreate.current = true;
            }}
            className={`${editing ? PRIMARY : BUTTON} shrink-0 text-sm`}
          >
            {editing ? '完了' : '編集'}
          </button>
        )}
      </div>

      {lostNotice && (
        <p className="mt-2 rounded-xl border-2 border-control bg-surface px-3 py-2 text-sm font-bold">
          {LOST_ROUTE}
        </p>
      )}

      {!editing && progress && (
        <>
          <p className="mt-1 text-sm text-muted tabular-nums">
            任意を除いて {progress.total}件中 <strong className="text-ink">{progress.done}件</strong>
            を視聴済み
          </p>
          <div
            role="progressbar"
            aria-label="ルートの進捗"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            aria-valuetext={`${progress.total}件中${progress.done}件`}
            className="mt-2 h-2 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-accent motion-safe:transition-[width]"
              style={{
                width: `${progress.total === 0 ? 0 : (progress.done / progress.total) * 100}%`,
              }}
            />
          </div>
        </>
      )}

      {!route && !editing && (
        <div className="py-10 text-center">
          <p>このシリーズには、まだルートがありません。</p>
          <button ref={createRef} type="button" onClick={startEditing} className={`${BUTTON} mt-4`}>
            ルートを作る
          </button>
        </div>
      )}

      {!editing && route && entries.length === 0 && (
        <p className="py-10 text-center">
          このルートには、まだ作品がありません。「編集」から追加できます。
        </p>
      )}

      {!editing && entries.length > 0 && (
        <ol className="-mx-4 mt-3 border-t border-line">
          {entries.map(({ item, work }, index) => (
            <WorkRow
              key={work.id}
              work={work}
              showCanon
              position={index + 1}
              extra={
                (item.optional || item.note) && (
                  <span className="mt-1 block text-sm [overflow-wrap:anywhere]">
                    {item.optional && (
                      <span className="mr-2 inline-block rounded border border-dashed border-control px-1.5 text-xs leading-5 font-bold">
                        任意
                      </span>
                    )}
                    {item.note}
                  </span>
                )
              }
              {...row}
            />
          ))}
        </ol>
      )}

      {editing && route && route.id === edit.target && (
        <RouteEditor
          key={route.id}
          series={series}
          route={route}
          store={store}
          onAnnounce={setAnnouncement}
          onDeleted={() => {
            // 自分で削除したときは、残りの先頭の編集を続ける
            setEdit({ target: routes.find((r) => r.id !== route.id)?.id ?? null });
            editRef.current?.focus();
          }}
        />
      )}
      {editing && <NewRoute onCreate={create} autoFocus={!route} />}

      {/* 並びの変化などを読み上げに伝える。枠は常に置いておく */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
