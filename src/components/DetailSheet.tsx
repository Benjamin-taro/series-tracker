import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { personInfo, visibleCast } from '../lib/characters';
import { formatDateJa } from '../lib/date';
import { prerequisiteWorks, routesContaining } from '../lib/detail';
import { isUnreleased } from '../lib/release';
import { isConcealed } from '../lib/spoiler';
import { isWatched } from '../lib/watched';
import type { Route, Series, Work } from '../schema';
import { Badge } from './Badge';
import { BUTTON } from './buttonStyles';
import { CheckMark } from './CheckMark';
import { CANON_LABEL, OTHER_WORLD_LABEL } from './labels';
import { PersonLabel, PersonName } from './PersonLabel';
import { Sheet } from './Sheet';
import { TypeTag } from './TypeTag';
import type { RowContext } from './WorkRow';
import { MainTitle, SubTitle } from './WorkTitle';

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

/** 最初に出す登場人物の数。大作では60人を超える */
const CAST_LIMIT = 12;

function Cast({ series, work, row }: { series: Series; work: Work; row: RowContext }) {
  const [all, setAll] = useState(false);
  const firstRest = useRef<HTMLLIElement>(null);
  const cast = visibleCast(work, row);
  const shown = all ? cast : cast.slice(0, CAST_LIMIT);
  useLayoutEffect(() => {
    if (all) firstRest.current?.focus({ preventScroll: true });
  }, [all]);

  if (cast.length === 0) return <>情報なし</>;
  return (
    <>
      <ul className="space-y-1.5 leading-snug">
        {shown.map((name, i) => (
          <li
            key={name}
            ref={i === CAST_LIMIT ? firstRest : undefined}
            tabIndex={i === CAST_LIMIT ? -1 : undefined}
            className="outline-none"
          >
            <PersonName name={name} info={personInfo(series.people, name, row)} />{' '}
            <PersonLabel name={name} info={personInfo(series.people, name, row)} />
          </li>
        ))}
      </ul>
      {shown.length < cast.length && (
        <button type="button" onClick={() => setAll(true)} className={`${BUTTON} mt-3 text-sm`}>
          ほか{cast.length - shown.length}人を表示
        </button>
      )}
    </>
  );
}

/** ネタバレになりうる項目 */
export function SpoilerFields({ series, work, row }: { series: Series; work: Work; row: RowContext }) {
  return (
    <dl>
      <Field label="位置付け">{work.positioning}</Field>
      <Field label="登場人物">
        <Cast key={work.id} series={series} work={work} row={row} />
      </Field>
      <Field label={series.timelineLabel}>
        {work.timeline ? work.timeline.label : '設定なし'}
        {work.timeline?.note && (
          <span className="mt-1 block text-sm text-muted">{work.timeline.note}</span>
        )}
      </Field>
      {work.otherWorld && (
        <Field label="舞台">
          <Badge>{OTHER_WORLD_LABEL}</Badge>
        </Field>
      )}
      {work.relatedNote && <Field label="本編との関係">{work.relatedNote}</Field>}
    </dl>
  );
}

/** 公式ページへのリンク。外部サイトなので新しいタブで開く */
function Links({ links, maySpoil }: { links: Work['links']; maySpoil: boolean }) {
  const warningId = useId();

  return (
    <section className="border-t border-line py-3">
      <h3 className="text-xs font-bold text-muted">公式ページ（外部サイト）</h3>
      {maySpoil && (
        <p id={warningId} className="mt-1 text-sm text-muted">
          リンク先にはネタバレがあるかもしれません。
        </p>
      )}
      <ul className="mt-2 space-y-2">
        {links.map((link) => (
          <li key={link.url}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-describedby={maySpoil ? warningId : undefined}
              className="flex min-h-12 flex-wrap items-center gap-x-3 rounded-xl border border-control px-4 py-2"
            >
              <span className="min-w-0 flex-[1_1_6rem] font-bold [overflow-wrap:anywhere]">
                {link.label}
              </span>
              <span aria-hidden="true" className="shrink-0 text-xs font-bold text-muted">
                新しいタブ ↗
              </span>
              <span className="sr-only">（外部サイトを新しいタブで開く）</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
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
        <MainTitle work={work} />
      </h2>
      <p>
        <SubTitle work={work} className="mt-1 text-sm" />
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
              位置付け、登場人物、{series.timelineLabel}
              {work.relatedNote ? '、本編との関係' : ''}
            </span>
          </button>
        </div>
      ) : (
        <SpoilerFields series={series} work={work} row={row} />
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
                    className="flex min-h-12 w-full flex-wrap items-center gap-x-3 border-b border-line py-2 text-left"
                  >
                    <span className="min-w-0 flex-[1_1_6rem] font-bold [overflow-wrap:anywhere]">
                      <MainTitle work={required} />{' '}
                      <SubTitle work={required} />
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

      {work.links.length > 0 && (
        <Links
          links={work.links}
          maySpoil={isConcealed(row.watched, work.id, row.hideSpoilers)}
        />
      )}
    </>
  );
}

/** 作品の詳細 */
export function DetailSheet({ onClose, warning, ...props }: Props & { warning?: ReactNode }) {
  const { work, row } = props;
  const watched = isWatched(row.watched, work.id);

  return (
    <Sheet
      titleId="sheet-title"
      focusKey={work.id}
      onClose={onClose}
      footer={
        <>
          {warning}
          <button
            type="button"
            aria-pressed={watched}
            onClick={(event) => row.onToggle(work.id, event.detail === 0)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-control text-lg font-bold aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink"
          >
            {watched && <CheckMark className="h-5 w-5" />}
            {watched ? '視聴済み' : '視聴済みにする'}
          </button>
        </>
      }
    >
      <SheetBody {...props} />
    </Sheet>
  );
}
