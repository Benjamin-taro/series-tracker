// 人物で追う表示の中身 (ARCHITECTURE §4.5、D-021)
import type { Alias, Person, WatchedMap, Work } from '../schema';
import { sortByRelease } from './sort';
import { isConcealed } from './spoiler';
import { isWatched } from './watched';

export type Character = {
  /** 画面に出す名前 */
  name: string;
  /** この人物にまとめた名前。つないでいない間は自分の名前だけ */
  names: string[];
  /** 出演作。公開順 */
  works: Work[];
  watchedCount: number;
};

/** 今、画面に出してよい出演者。伏せる出演は、その作品を観たあとだけ加える */
export function visibleCast(
  work: Work,
  { watched, hideSpoilers }: { watched: WatchedMap; hideSpoilers: boolean },
): string[] {
  return isConcealed(watched, work.id, hideSpoilers)
    ? work.characters
    : [...work.characters, ...work.surpriseCharacters];
}

export type PersonInfo = { en: string | null; aka: Person['aka'] };

/**
 * 名前に添える英語名と、本名や別名。名前と同じものは返さない。
 * ネタバレを隠すときは、after の作品を観るまで、本名や別名があることも返さない。
 */
export function personInfo(
  people: Readonly<Record<string, Person>>,
  name: string,
  { watched, hideSpoilers }: { watched: WatchedMap; hideSpoilers: boolean },
): PersonInfo {
  const person = Object.hasOwn(people, name) ? people[name] : undefined;
  if (!person) return { en: null, aka: [] };
  return {
    en: person.en === name ? null : person.en,
    aka: person.aka.filter(
      ({ ja, after }) => ja !== name && (after === null || !isConcealed(watched, after, hideSpoilers)),
    ),
  };
}

type Input = {
  works: readonly Work[];
  aliases: readonly Alias[];
  watched: WatchedMap;
  hideSpoilers: boolean;
};

export const watchedCountOf = (works: readonly Work[], watched: WatchedMap): number =>
  works.filter((work) => isWatched(watched, work.id)).length;

/**
 * 出せる人物の一覧。出演作の多い順、同じなら最初の出演作の公開順、それも同じならデータの順。
 * ネタバレを隠すときは、視聴済みの作品に出た人物だけを返し、
 * aliases は after の作品を観るまでつながない（つながりがあることも返さない）。
 * 伏せる出演は、その作品を観るまで本数にも入れない。
 */
export function listCharacters({ works, aliases, watched, hideSpoilers }: Input): Character[] {
  const joined = new Map<string, readonly string[]>();
  for (const { names, after } of aliases) {
    if (hideSpoilers && after !== null && !isWatched(watched, after)) continue;
    for (const name of names) joined.set(name, names);
  }

  // Map に入れた順が、データに最初に出た順になる
  const people = new Map<string, { names: readonly string[]; workIds: Set<string> }>();
  for (const work of works) {
    for (const character of visibleCast(work, { watched, hideSpoilers })) {
      const names = joined.get(character) ?? [character];
      const key = names[0] ?? character;
      const person = people.get(key) ?? { names, workIds: new Set<string>() };
      person.workIds.add(work.id);
      people.set(key, person);
    }
  }

  const released = sortByRelease(works);
  return [...people]
    .map(([name, { names, workIds }]) => {
      const own = released.filter((work) => workIds.has(work.id));
      return { name, names: [...names], works: own, watchedCount: watchedCountOf(own, watched) };
    })
    .filter((person) => !hideSpoilers || person.watchedCount > 0)
    .sort(
      (a, b) =>
        b.works.length - a.works.length ||
        (a.works[0]?.releaseDate ?? '').localeCompare(b.works[0]?.releaseDate ?? ''),
    );
}

/** 開いている人物の画面。チェックを外しても行が消えないように、一度出したものを覚えておく */
export type CharacterPage = {
  name: string;
  /** この画面で数える出演作。公開順 */
  works: Work[];
  /** 行として出している作品の id */
  shownIds: string[];
  /** 「未視聴の出演作」を開いた */
  expanded: boolean;
};

type View = { watched: WatchedMap; hideSpoilers: boolean };

function pageOf(
  name: string,
  works: Work[],
  previous: readonly string[],
  expanded: boolean,
  { watched, hideSpoilers }: View,
): CharacterPage {
  const kept = new Set(previous);
  const shownIds = works
    .filter((w) => expanded || !hideSpoilers || kept.has(w.id) || isWatched(watched, w.id))
    .map((w) => w.id);
  return { name, works, shownIds, expanded };
}

/** 人物を選んだとき。未視聴の出演作は畳んでおく */
export function openCharacter(character: Character, view: View): CharacterPage {
  return pageOf(character.name, character.works, [], false, view);
}

export function expandCharacter(page: CharacterPage, view: View): CharacterPage {
  return pageOf(page.name, page.works, page.shownIds, true, view);
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * 視聴記録が変わったあとの画面。出演作と行は増えるだけで減らさない。
 * 別の名前とつながったら、まとめた名前に移り、増えた未視聴の出演作は畳んでおく。一覧から出せなくなっても、そのまま残す。
 * 変わりがなければ、同じオブジェクトを返す。
 * @param people 今の listCharacters の結果
 * @param works シリーズの全作品
 */
export function followCharacter(
  page: CharacterPage,
  people: readonly Character[],
  works: readonly Work[],
  view: View,
): CharacterPage {
  const found = people.find((person) => person.names.includes(page.name));
  const ids = new Set([...page.works, ...(found?.works ?? [])].map((w) => w.id));
  // つながって出演作が増えたら畳み直す。押していないのに、未視聴の作品の題名を並べないため
  const grown = ids.size > page.works.length;
  const next = pageOf(
    found?.name ?? page.name,
    sortByRelease(works).filter((w) => ids.has(w.id)),
    page.shownIds,
    page.expanded && !grown,
    view,
  );
  const same =
    next.name === page.name &&
    sameIds(
      next.works.map((w) => w.id),
      page.works.map((w) => w.id),
    ) &&
    sameIds(next.shownIds, page.shownIds);
  return same ? page : next;
}
