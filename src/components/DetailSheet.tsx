import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatDateJa } from '../lib/date';
import { prerequisiteWorks, routesContaining } from '../lib/detail';
import { isUnreleased } from '../lib/release';
import { isConcealed } from '../lib/spoiler';
import { isWatched } from '../lib/watched';
import type { Route, Series, Work } from '../schema';
import { Badge } from './Badge';
import { CheckMark } from './CheckMark';
import { CANON_LABEL } from './labels';
import { TypeTag } from './TypeTag';
import type { RowContext } from './WorkRow';

type Props = {
  series: Series;
  work: Work;
  routes: readonly Route[];
  row: RowContext;
  onClose: () => void;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-t border-line py-3">
      <dt className="text-xs font-bold text-muted">{label}</dt>
      <dd className="mt-1 leading-relaxed [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** ネタバレになりうる項目 */
function SpoilerFields({ series, work }: { series: Series; work: Work }) {
  return (
    <dl>
      <Field label="位置付け">{work.positioning}</Field>
      <Field label="主要キャラクター">
        {work.characters.length > 0 ? work.characters.join('、') : '情報なし'}
      </Field>
      <Field label={series.timelineLabel}>
        {work.timeline ? work.timeline.label : '設定なし'}
        {work.timeline?.note && (
          <span className="mt-1 block text-sm text-muted">{work.timeline.note}</span>
        )}
      </Field>
      {work.relatedNote && <Field label="本編との関係">{work.relatedNote}</Field>}
    </dl>
  );
}

/** 作品ごとの中身。作品が変わると作り直すので、開いた状態は持ち越さない */
function SheetBody({ series, work, routes, row }: Omit<Props, 'onClose'>) {
  const [revealed, setRevealed] = useState(false);
  const concealed = isConcealed(row.watched, work.id, row.hideSpoilers) && !revealed;
  const prerequisites = prerequisiteWorks(series.works, work);
  const inRoutes = routesContaining(routes, work.id);
  const length =
    work.runtimeMinutes !== null
      ? { label: '上映時間', value: `${work.runtimeMinutes}分` }
      : work.episodes !== null
        ? { label: '話数', value: `全${work.episodes}話` }
        : { label: '上映時間・話数', value: '情報なし' };

  return (
    <>
      <h2
        id="sheet-title"
        tabIndex={-1}
        className="pt-1 font-display text-2xl leading-snug font-bold outline-none [overflow-wrap:anywhere] [word-break:auto-phrase]"
      >
        {work.titleJa}
      </h2>
      <p lang="en" className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
        {work.titleOriginal}
      </p>
      <p className="mt-2 mb-3 flex flex-wrap items-center gap-2 text-sm">
        <TypeTag type={work.type} />
        <Badge>{CANON_LABEL[work.canon]}</Badge>
        {isUnreleased(work, row.today) && <Badge>公開前</Badge>}
      </p>

      <dl className="grid grid-cols-2 gap-x-4">
        <Field label="公開日（米国）">{formatDateJa(work.releaseDate)}</Field>
        <Field label="公開日（日本）">
          {work.releaseDateJp ? formatDateJa(work.releaseDateJp) : '情報なし'}
        </Field>
      </dl>
      <dl>
        <Field label={length.label}>{length.value}</Field>
      </dl>

      {concealed ? (
        <div className="border-t border-line py-3">
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="min-h-14 w-full rounded-xl border border-dashed border-control px-4 py-2 text-left"
          >
            <span className="block font-bold">位置付けなどを開く</span>
            <span className="block text-xs text-muted">
              位置付け、主要キャラクター、{series.timelineLabel}
              {work.relatedNote ? '、本編との関係' : ''}
            </span>
          </button>
        </div>
      ) : (
        <SpoilerFields series={series} work={work} />
      )}

      <section className="border-t border-line py-3">
        <h3 className="text-xs font-bold text-muted">前提作品</h3>
        {prerequisites.length === 0 ? (
          <p className="mt-1">なし</p>
        ) : (
          <ul className="mt-1">
            {prerequisites.map((required) => {
              const done = isWatched(row.watched, required.id);
              return (
                <li key={required.id}>
                  <button
                    type="button"
                    onClick={() => row.onOpen(required.id)}
                    className="flex min-h-12 w-full items-center gap-3 border-b border-line py-2 text-left"
                  >
                    <span className="min-w-0 flex-1 font-bold [overflow-wrap:anywhere]">
                      {required.titleJa}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 text-xs font-bold ${done ? 'text-accent' : 'text-muted'}`}
                    >
                      {done && <CheckMark className="h-4 w-4" />}
                      {done ? '視聴済み' : '未視聴'}
                    </span>
                    <span aria-hidden="true" className="text-muted">
                      ›
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {inRoutes.length > 0 && (
        <section className="border-t border-line py-3">
          <h3 className="text-xs font-bold text-muted">入っているルート</h3>
          <ul className="mt-1 space-y-1">
            {inRoutes.map(({ route, item }) => (
              <li key={route.id} className="[overflow-wrap:anywhere]">
                <span className="font-bold">{route.name}</span>
                {item.optional && <span className="text-sm text-muted">（任意）</span>}
                {item.note && <span className="block text-sm text-muted">{item.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** 下から開く詳細。dialog を使うので、開いている間は後ろを操作できない */
export function DetailSheet({ onClose, ...props }: Props) {
  const { work, row } = props;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const downOnBackdrop = useRef(false);
  const watched = isWatched(row.watched, work.id);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  // showModal のあとで見出しに移す。前提作品に移ったときも先頭から読めるようにする
  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('#sheet-title')?.focus();
  }, [work.id]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="sheet-title"
      className="sheet mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-line bg-surface p-0 text-ink backdrop:bg-black/60 open:flex"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // ブラウザが cancel を飛ばして閉じた場合も、URL を合わせる
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      // 中身は dialog いっぱいに敷いているので、dialog 自身が押されたら背景のタップ
      onPointerDown={(event) => {
        downOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (downOnBackdrop.current && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex shrink-0 justify-end px-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg px-4 text-sm font-bold"
        >
          <span aria-hidden="true">✕ </span>閉じる
        </button>
      </div>
      <div key={work.id} className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4">
        <SheetBody {...props} />
      </div>
      <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          aria-pressed={watched}
          onClick={() => row.onToggle(work.id)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-control text-lg font-bold aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink"
        >
          {watched && <CheckMark className="h-5 w-5" />}
          {watched ? '視聴済み' : '視聴済みにする'}
        </button>
      </div>
    </dialog>
  );
}
