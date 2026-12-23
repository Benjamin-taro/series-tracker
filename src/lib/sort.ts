import type { Group, Parent, Series, Work } from '../schema';

export type SortKey = 'release' | 'timeline' | 'group';

/** 一覧の1区切り。画面はこの順に並べる */
export type Section =
  | { kind: 'main'; works: Work[] }
  | { kind: 'timeline'; works: Work[] }
  | { kind: 'group'; group: Group; parent: Parent | null; works: Work[] }
  | { kind: 'ungrouped'; works: Work[] }
  | { kind: 'related'; works: Work[] }
  | { kind: 'non_canon'; works: Work[] };

/** 公開日の古い順。同じ日はデータに書いた順 */
export function sortByRelease(works: readonly Work[]): Work[] {
  return [...works].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
}

/** 作中の時系列順。timeline が null の作品は末尾に公開順で置く */
export function sortByTimeline(works: readonly Work[]): Work[] {
  return sortByRelease(works).sort((a, b) => {
    if (a.timeline && b.timeline) return a.timeline.order - b.timeline.order;
    if (a.timeline) return -1;
    if (b.timeline) return 1;
    return 0;
  });
}

/** 関連作と非正史の別枠 */
function extraSections(works: readonly Work[]): Section[] {
  return [
    { kind: 'related', works: works.filter((w) => w.canon === 'related') },
    { kind: 'non_canon', works: works.filter((w) => w.canon === 'non_canon') },
  ];
}

function groupSections(series: Series, main: readonly Work[]): Section[] {
  const parents = new Map(series.parents.map((p) => [p.id, p]));
  const groupIds = new Set(series.groups.map((g) => g.id));
  const sections: Section[] = series.groups.map((group) => ({
    kind: 'group',
    group,
    parent: group.parent ? (parents.get(group.parent) ?? null) : null,
    works: main.filter((w) => w.group === group.id),
  }));
  // group のない本編も黙って消さない
  sections.push({
    kind: 'ungrouped',
    works: main.filter((w) => w.group === null || !groupIds.has(w.group)),
  });
  return sections;
}

/** 並び替えの結果を区切りの列にする。作品のない区切りは返さない */
export function arrangeWorks(series: Series, sortKey: SortKey): Section[] {
  const sections = ((): Section[] => {
    if (sortKey === 'timeline') {
      return [{ kind: 'timeline', works: sortByTimeline(series.works) }];
    }
    const sorted = sortByRelease(series.works);
    const main = sorted.filter((w) => w.canon === 'main');
    const head: Section[] =
      sortKey === 'release' ? [{ kind: 'main', works: main }] : groupSections(series, main);
    return [...head, ...extraSections(sorted)];
  })();
  return sections.filter((section) => section.works.length > 0);
}
