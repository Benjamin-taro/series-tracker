import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { neighborAfterRemoval } from '../lib/focus';
import { titlesOf } from '../lib/lang';
import { countChars, limitName, ROUTE_NAME_MAX } from '../lib/routeName';
import { addCandidates, routeEntries, type Direction, type RouteEntry } from '../lib/routes';
import { yearOf } from '../lib/date';
import type { TrackerStore } from '../lib/store';
import type { Route, Series, Work } from '../schema';
import { BUTTON, DANGER } from './buttonStyles';
import { Confirm } from './Confirm';
import { TypeTag } from './TypeTag';
import { isComposingKey, useDraft } from './useDraft';
import { useLang } from './useLang';
import { useNameLimit } from './useNameLimit';
import { MainTitle, SubTitle } from './WorkTitle';

// 16px より小さいと、iOS が入力のたびに画面を拡大する
const INPUT =
  'min-h-11 w-full min-w-0 scroll-mb-28 rounded-lg border border-control bg-surface px-3 text-base';

/** Enter で欄を離れて保存する。変換の確定の Enter では何もしない */
const blurOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === 'Enter' && !isComposingKey(event)) event.currentTarget.blur();
};

/** 描き直したあとで、selector の部品にフォーカスする */
function useFocusLater() {
  const next = useRef<string | null>(null);
  useEffect(() => {
    if (next.current === null) return;
    const target = document.querySelector<HTMLElement>(next.current);
    next.current = null;
    target?.focus();
    target?.scrollIntoView({ block: 'nearest' });
  });
  return (selector: string) => {
    next.current = selector;
  };
}

/** 字数の表示。上限に達したことは読み上げにも伝える */
function NameCount({ id, text }: { id: string; text: string }) {
  const count = countChars(text);
  return (
    <p id={id} className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
      <span role="status" className="font-bold text-ink">
        {count < ROUTE_NAME_MAX
          ? ''
          : count === ROUTE_NAME_MAX
            ? `上限の${ROUTE_NAME_MAX}字です。`
            : `${ROUTE_NAME_MAX}字を超えています。これ以上は増やせません。`}
      </span>
      <span className="shrink-0 tabular-nums">
        {count} / {ROUTE_NAME_MAX}字
      </span>
    </p>
  );
}

function NameField({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [rejected, setRejected] = useState(false);
  const countId = useId();
  const draft = useDraft(name, (text) => {
    setRejected(text.trim() === '');
    // 変換中のままページを離れた場合も、上限に収める
    onSave(limitName(name, text).text);
  });
  const limit = useNameLimit(draft.text, (text) => {
    setRejected(false);
    draft.change(text);
  });
  const empty = draft.text.trim() === '';

  return (
    <div className="mt-3">
      <label className="block">
        <span className="text-xs font-bold text-muted">ルート名</span>
        <input
          type="text"
          value={draft.text}
          aria-invalid={empty}
          aria-describedby={countId}
          {...limit}
          onBlur={draft.flush}
          onKeyDown={blurOnEnter}
          className={`${INPUT} mt-1 font-bold`}
        />
      </label>
      <NameCount id={countId} text={draft.text} />
      <p role="alert" className="text-sm font-bold text-special">
        {empty ? '名前は空にできません。' : rejected ? '名前は空にできないので、元に戻しました。' : ''}
      </p>
    </div>
  );
}

type ItemProps = {
  entry: RouteEntry;
  position: number;
  total: number;
  onMove: (direction: Direction) => void;
  onOptional: (optional: boolean) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
};

const MOVE =
  'h-11 w-11 shrink-0 scroll-mb-28 rounded-lg border border-control text-lg font-bold aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:border-line aria-disabled:text-control';

function EditorItem(props: ItemProps) {
  const { entry, position, total } = props;
  const { item, work } = entry;
  const title = titlesOf(work, useLang()).main;
  const [confirming, setConfirming] = useState(false);
  const removeRef = useRef<HTMLButtonElement>(null);
  const note = useDraft(item.note ?? '', props.onNote);

  // 端では disabled にしない。フォーカスが外れて、続けて操作できなくなる
  const moveButton = (direction: Direction, label: string, arrow: string, atEnd: boolean) => (
    <button
      type="button"
      data-move={`${direction}:${work.id}`}
      aria-label={`${label}: ${title}`}
      aria-disabled={atEnd}
      onClick={() => {
        if (!atEnd) props.onMove(direction);
      }}
      className={MOVE}
    >
      <span aria-hidden="true">{arrow}</span>
    </button>
  );

  return (
    <li className="border-b border-line py-3">
      <p className="leading-snug font-bold [overflow-wrap:anywhere] [word-break:auto-phrase]">
        <span className="mr-2 font-display text-lg tabular-nums">
          {position}
          <span className="sr-only">番目</span>
        </span>
        <MainTitle work={work} />{' '}
        <SubTitle work={work} />
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {moveButton('up', '上へ移動', '↑', position === 1)}
        {moveButton('down', '下へ移動', '↓', position === total)}
        <label className="flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm font-bold">
          <input
            type="checkbox"
            aria-label={`任意: ${title}`}
            checked={item.optional ?? false}
            onChange={(event) => props.onOptional(event.currentTarget.checked)}
            className="h-6 w-6 scroll-mb-28 accent-accent"
          />
          任意
        </label>
        <button
          ref={removeRef}
          type="button"
          data-remove={work.id}
          aria-label={`外す: ${title}`}
          aria-expanded={confirming}
          onClick={() => setConfirming(true)}
          className="ml-auto min-h-11 shrink-0 scroll-mb-28 rounded-lg border border-control px-3 text-sm font-bold"
        >
          外す
        </button>
      </div>
      <input
        type="text"
        aria-label={`メモ: ${title}`}
        placeholder="メモ"
        value={note.text}
        onChange={(event) => note.change(event.currentTarget.value)}
        onBlur={note.flush}
        onKeyDown={blurOnEnter}
        className={`${INPUT} mt-2 placeholder:text-muted`}
      />
      {confirming && (
        <Confirm title={`『${title}』をルートから外しますか？`}>
          <p className="mt-1 text-sm">メモも消えます。視聴の記録は変わりません。</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                removeRef.current?.focus();
              }}
              className={BUTTON}
            >
              やめる
            </button>
            <button type="button" onClick={props.onRemove} className={DANGER}>
              外す
            </button>
          </div>
        </Confirm>
      )}
    </li>
  );
}

/** 題名で探して、末尾に足す */
function AddWork({
  works,
  route,
  onAdd,
}: {
  works: readonly Work[];
  route: Route;
  onAdd: (work: Work, nextCandidateId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const candidates = open ? addCandidates(works, route, query) : [];

  return (
    <div className="mt-4">
      <button
        type="button"
        data-add-toggle
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${BUTTON} w-full scroll-mb-28`}
      >
        {open ? '追加を閉じる' : '作品を追加'}
      </button>
      {open && (
        <div className="mt-2 rounded-xl border border-line bg-surface p-3">
          <label className="block">
            <span className="text-xs font-bold text-muted">日本語か英語の題名で探す</span>
            <input
              type="search"
              data-add-search
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              className={`${INPUT} mt-1`}
            />
          </label>
          <p role="status" className="mt-2 text-sm text-muted tabular-nums">
            {candidates.length === 0 ? '追加できる作品はありません。' : `${candidates.length}件`}
          </p>
          <ul className="max-h-72 overflow-y-auto overscroll-contain">
            {candidates.map((work) => (
              <li key={work.id} className="border-t border-line">
                <button
                  type="button"
                  data-candidate={work.id}
                  onClick={() =>
                    onAdd(
                      work,
                      neighborAfterRemoval(
                        candidates.map((w) => w.id),
                        work.id,
                      ),
                    )
                  }
                  className="flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-bold [overflow-wrap:anywhere]">
                      <MainTitle work={work} />
                    </span>{' '}
                    <SubTitle work={work} />
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted">
                      <TypeTag type={work.type} />
                      <span className="tabular-nums">{yearOf(work.releaseDate)}年公開</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-accent">＋ 追加</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type Props = {
  series: Series;
  route: Route;
  store: TrackerStore;
  onAnnounce: (message: string) => void;
  onDeleted: () => void;
};

/** 1つのルートの編集。ルートごとに作り直すので、書きかけは別のルートに移らない */
export function RouteEditor({ series, route, store, onAnnounce, onDeleted }: Props) {
  const lang = useLang();
  const [deleting, setDeleting] = useState(false);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const focusLater = useFocusLater();
  const entries = routeEntries(route, series.works);
  const ids = entries.map((entry) => entry.work.id);

  return (
    <>
      <NameField name={route.name} onSave={(name) => store.renameRoute(series.id, route.id, name)} />

      {entries.length === 0 ? (
        <p className="py-4 text-center">このルートには、まだ作品がありません。</p>
      ) : (
        <ol className="border-t border-line">
          {entries.map((entry, index) => {
            const { id } = entry.work;
            const title = titlesOf(entry.work, lang).main;
            return (
              <EditorItem
                key={id}
                entry={entry}
                position={index + 1}
                total={entries.length}
                onMove={(direction) => {
                  store.moveRouteItem(series.id, route.id, id, direction);
                  focusLater(`[data-move="${direction}:${id}"]`);
                  const position = index + (direction === 'up' ? 0 : 2);
                  onAnnounce(`『${title}』を${position}番目にしました（全${entries.length}件）。`);
                }}
                onOptional={(optional) =>
                  store.setRouteItemOptional(series.id, route.id, id, optional)
                }
                onNote={(note) => store.setRouteItemNote(series.id, route.id, id, note)}
                onRemove={() => {
                  const next = neighborAfterRemoval(ids, id);
                  store.removeRouteItem(series.id, route.id, id);
                  focusLater(next === null ? '[data-add-toggle]' : `[data-remove="${next}"]`);
                  onAnnounce(`『${title}』をルートから外しました。`);
                }}
              />
            );
          })}
        </ol>
      )}

      <AddWork
        works={series.works}
        route={route}
        onAdd={(work, nextCandidateId) => {
          store.addRouteItem(series.id, route.id, work.id);
          focusLater(
            nextCandidateId === null
              ? '[data-add-search]'
              : `[data-candidate="${nextCandidateId}"]`,
          );
          onAnnounce(`『${titlesOf(work, lang).main}』を${entries.length + 1}番目に追加しました。`);
        }}
      />

      <div className="mt-6 border-t border-line pt-4">
        <button
          ref={deleteRef}
          type="button"
          aria-expanded={deleting}
          onClick={() => setDeleting(true)}
          className={`${DANGER} w-full scroll-mb-28`}
        >
          このルートを削除
        </button>
        {deleting && (
          <Confirm title={`ルート「${route.name}」を削除しますか？`}>
            <p className="mt-1 text-sm">
              作品の並びとメモが消えます。視聴の記録は変わりません。
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleting(false);
                  deleteRef.current?.focus();
                }}
                className={BUTTON}
              >
                やめる
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleted();
                  onAnnounce(`ルート「${route.name}」を削除しました。`);
                  store.deleteRoute(series.id, route.id);
                }}
                className={DANGER}
              >
                削除する
              </button>
            </div>
          </Confirm>
        )}
      </div>
    </>
  );
}

export function NewRoute({
  onCreate,
  autoFocus,
}: {
  onCreate: (name: string) => void;
  /** ルートがないシリーズでは、押したボタンが消えるのでここへ移す */
  autoFocus: boolean;
}) {
  const [name, setName] = useState('');
  const empty = name.trim() === '';
  const countId = useId();
  const limit = useNameLimit(name, setName);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (empty) return;
    onCreate(limitName('', name).text);
    setName('');
  };

  return (
    <form onSubmit={submit} className="mt-6 border-t border-line pt-4">
      <label className="block">
        <span className="text-xs font-bold text-muted">新しいルートの名前</span>
        <span className="mt-1 flex gap-2">
          <input
            type="text"
            autoFocus={autoFocus}
            value={name}
            aria-describedby={countId}
            {...limit}
            onKeyDown={(event) => {
              // 変換の確定の Enter で送信しない
              if (event.key === 'Enter' && isComposingKey(event)) event.preventDefault();
            }}
            className={INPUT}
          />
          <button
            type="submit"
            aria-disabled={empty}
            className={`${BUTTON} shrink-0 scroll-mb-28 text-sm aria-disabled:cursor-default aria-disabled:border-dashed aria-disabled:text-muted`}
          >
            作成
          </button>
        </span>
      </label>
      <NameCount id={countId} text={name} />
    </form>
  );
}
