import { useLayoutEffect, useRef, useState } from 'react';
import {
  expandCharacter,
  followCharacter,
  listCharacters,
  openCharacter,
  personInfo,
  watchedCountOf,
  type Character,
  type CharacterPage,
  type PersonInfo,
} from '../lib/characters';
import type { Series } from '../schema';
import { BUTTON } from './buttonStyles';
import { PersonLabel, PersonName } from './PersonLabel';
import { WorkRow, type RowContext } from './WorkRow';

type Props = {
  series: Series;
  /** 全体を置き換えるたびに増える。増えたら、覚えていた行を捨てる */
  generation: number;
  row: RowContext;
};

/** 次の描画のあとにフォーカスする場所 */
type Target =
  | { kind: 'heading' }
  | { kind: 'person'; name: string }
  | { kind: 'work'; workId: string; fromKeyboard: boolean };

function PersonItem({
  person,
  info,
  onSelect,
}: {
  person: Character;
  info: PersonInfo;
  onSelect: () => void;
}) {
  const total = person.works.length;
  return (
    <li className="border-b border-line">
      <button
        type="button"
        data-character={person.name}
        onClick={onSelect}
        className="block min-h-16 w-full scroll-mt-16 scroll-mb-28 px-4 py-2.5 text-left hover:bg-surface"
      >
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="min-w-0 font-bold [overflow-wrap:anywhere]">
            <PersonName name={person.name} info={info} />
          </span>
          <span className="ml-auto text-sm text-muted tabular-nums">
            {total}本中<strong className="text-ink">{person.watchedCount}本</strong>
            <span className="sr-only">を視聴済み</span>
          </span>
        </span>{' '}
        <PersonLabel name={person.name} info={info} />
        {/* 本数は上の文で伝わるので、棒は読み上げない */}
        <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${total === 0 ? 0 : (person.watchedCount / total) * 100}%` }}
          />
        </span>
      </button>
    </li>
  );
}

/** 人物で追う表示。人物の一覧と、選んだ人物の出演作 */
export function CharacterView({ series, generation, row }: Props) {
  const { watched, hideSpoilers } = row;
  const view = { watched, hideSpoilers };
  const people = listCharacters({
    works: series.works,
    aliases: series.aliases,
    ...view,
  });
  // 設定の変更と全体の置き換えのあとは、覚えていた内容を引き継がない
  const scope = `${generation}:${hideSpoilers}`;
  const [selected, setSelected] = useState<{ scope: string; page: CharacterPage } | null>(null);
  const [showSingles, setShowSingles] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pending = useRef<Target | null>(null);

  let page: CharacterPage | null = null;
  if (selected) {
    if (selected.scope === scope) {
      page = followCharacter(selected.page, people, series.works, view);
    } else {
      const found = people.find((p) => p.names.includes(selected.page.name));
      page = found ? openCharacter(found, view) : null;
    }
    // 描画中の更新。変わりがなければ同じオブジェクトなので、繰り返さない
    if (page !== selected.page || scope !== selected.scope) {
      setSelected(page ? { scope, page } : null);
    }
  }

  useLayoutEffect(() => {
    const target = pending.current;
    const root = rootRef.current;
    if (!target || !root) return;
    pending.current = null;
    if (target.kind === 'work') {
      // マウスやタップでは、画面を動かさず枠も出さない
      const options: FocusOptions & { focusVisible: boolean } = {
        preventScroll: !target.fromKeyboard,
        focusVisible: target.fromKeyboard,
      };
      root.querySelector<HTMLElement>(`[data-work-link="${target.workId}"]`)?.focus(options);
      return;
    }
    // 名前はセレクタに埋め込まず、値を比べて探す
    const person =
      target.kind === 'person'
        ? [...root.querySelectorAll<HTMLElement>('[data-character]')].find(
            (element) => element.dataset.character === target.name,
          )
        : undefined;
    (person ?? root.querySelector<HTMLElement>('[data-heading]'))?.focus();
  });

  const select = (person: Character) => {
    pending.current = { kind: 'heading' };
    setSelected({ scope, page: openCharacter(person, view) });
  };

  if (page) {
    const shown = new Set(page.shownIds);
    const rows = page.works.filter((w) => shown.has(w.id));
    const rest = page.works.filter((w) => !shown.has(w.id));
    // チェックを外して残した行があるときは、畳んでいる本数が未視聴の全部ではない
    const others = rows.some((w) => !Object.hasOwn(watched, w.id));
    const name = page.name;
    const info = personInfo(series.people, name, view);
    const current = page;

    const back = () => {
      pending.current = { kind: 'person', name };
      if (people.some((p) => p.name === name && p.works.length === 1)) setShowSingles(true);
      setSelected(null);
    };

    return (
      <div ref={rootRef} className="px-4 pt-3 pb-4">
        <button type="button" onClick={back} className={`${BUTTON} text-sm`}>
          <span aria-hidden="true">‹ </span>人物の一覧
        </button>
        <h2
          data-heading
          tabIndex={-1}
          className="mt-3 scroll-mt-16 font-display text-xl font-bold outline-none [overflow-wrap:anywhere]"
        >
          <PersonName name={name} info={info} />
        </h2>
        <PersonLabel name={name} info={info} />
        <p className="mt-1 text-sm text-muted tabular-nums">
          出演作{page.works.length}本中{' '}
          <strong className="text-ink">{watchedCountOf(page.works, watched)}本</strong>を視聴済み
        </p>
        {hideSpoilers && (
          <p className="mt-1 text-xs text-muted">
            未視聴の作品では「{series.timelineLabel}」を隠しています。
          </p>
        )}
        {rows.length > 0 && (
          <ul className="-mx-4 mt-3 border-t border-line">
            {rows.map((work) => (
              <WorkRow key={work.id} work={work} showCanon {...row} />
            ))}
          </ul>
        )}
        {rest.length > 0 && (
          <button
            type="button"
            onClick={(event) => {
              const first = rest[0];
              if (first) {
                pending.current = {
                  kind: 'work',
                  workId: first.id,
                  fromKeyboard: event.detail === 0,
                };
              }
              setSelected({ scope, page: expandCharacter(current, view) });
            }}
            className="mt-3 min-h-14 w-full rounded-xl border border-dashed border-control px-4 py-2 font-bold tabular-nums"
          >
            {others ? 'ほかの' : ''}未視聴の出演作 {rest.length}本
          </button>
        )}
      </div>
    );
  }

  const many = people.filter((p) => p.works.length > 1);
  const singles = people.filter((p) => p.works.length <= 1);
  const item = (person: Character) => (
    <PersonItem
      key={person.name}
      person={person}
      info={personInfo(series.people, person.name, view)}
      onSelect={() => select(person)}
    />
  );

  return (
    <div ref={rootRef} className="pt-3 pb-4">
      <h2 data-heading tabIndex={-1} className="sr-only">
        人物の一覧
      </h2>
      {people.length === 0 ? (
        <p className="px-4 py-10 text-center">
          {hideSpoilers && watchedCountOf(series.works, watched) === 0
            ? '作品をチェックすると、出演した人物がここに並びます。'
            : '表示できる人物の情報がありません。'}
        </p>
      ) : (
        <>
          <p className="px-4 pb-2 text-xs text-muted">
            各作品の主な登場人物を数えています。
            {hideSpoilers && '予告編でわからない出演は、その作品を観てから数えます。'}
          </p>
          {many.length > 0 && <ul className="border-t border-line">{many.map(item)}</ul>}
          {singles.length > 0 && (
            <>
              <div className="px-4 pt-3 pb-2">
                <button
                  type="button"
                  aria-expanded={showSingles}
                  onClick={() => setShowSingles(!showSingles)}
                  className="min-h-12 w-full rounded-xl border border-control bg-surface px-4 py-2 text-sm font-bold tabular-nums"
                >
                  出演作が1本の人物（{singles.length}人）
                  <span aria-hidden="true"> {showSingles ? '▲' : '▼'}</span>
                </button>
              </div>
              {showSingles && <ul className="border-t border-line">{singles.map(item)}</ul>}
            </>
          )}
        </>
      )}
    </div>
  );
}
