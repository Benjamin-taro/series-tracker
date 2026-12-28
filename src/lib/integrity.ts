import { parseUrl } from './url';
import { seriesSchema, type Series } from '../schema';

export type Issue = {
  file: string;
  /** JSON の中の場所。例: works[3].prerequisites[0] */
  path: string;
  message: string;
};

export type SeriesSource = {
  file: string;
  data: unknown;
};

export type CheckResult = {
  /** 問題が1件もなかったファイルのシリーズ */
  series: Series[];
  issues: Issue[];
};

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((acc, key) => {
    if (typeof key === 'number') return `${acc}[${key}]`;
    return acc ? `${acc}.${String(key)}` : String(key);
  }, '');
}

/** 配列内の id を集め、重複を報告する */
function collectIds(
  items: unknown,
  path: string,
  report: (path: string, message: string) => void,
): Set<string> {
  const seen = new Set<string>();
  asArray(items).forEach((item, i) => {
    if (!isObject(item) || typeof item.id !== 'string') return;
    if (seen.has(item.id)) report(`${path}[${i}].id`, `id "${item.id}" が重複している`);
    seen.add(item.id);
  });
  return seen;
}

/** 種別ごとに使わない欄 (DESIGN §5)。special はどちらも使える */
const UNUSED_FIELD: Record<string, 'episodes' | 'runtimeMinutes'> = {
  movie: 'episodes',
  animated_movie: 'episodes',
  live_series: 'runtimeMinutes',
  animated_series: 'runtimeMinutes',
};

/** スキーマでは表せない、作品1件の書き間違いを調べる */
function checkWork(work: Json, path: string, report: (path: string, message: string) => void): void {
  if (work.canon === 'main' && work.group === null) {
    report(`${path}.group`, '本編（canon: main）には group が必要');
  }

  const unused =
    typeof work.type === 'string' && Object.hasOwn(UNUSED_FIELD, work.type)
      ? UNUSED_FIELD[work.type]
      : undefined;
  if (unused && work[unused] !== null && work[unused] !== undefined) {
    report(`${path}.${unused}`, `${String(work.type)} では ${unused} を使わないので null にする`);
  }

  if (typeof work.positioning === 'string' && work.positioning.trim() === '') {
    report(`${path}.positioning`, 'positioning が空');
  }

  const seen = new Set<unknown>();
  asArray(work.prerequisites).forEach((id, i) => {
    if (typeof id !== 'string') return;
    const at = `${path}.prerequisites[${i}]`;
    if (id === work.id) report(at, `自分自身 "${id}" は前提作品にできない`);
    if (seen.has(id)) report(at, `作品 "${id}" が2回ある`);
    seen.add(id);
  });

  const cast = new Set<unknown>();
  for (const field of ['characters', 'surpriseCharacters'] as const) {
    asArray(work[field]).forEach((name, i) => {
      if (typeof name !== 'string') return;
      if (cast.has(name)) report(`${path}.${field}[${i}]`, `人物 "${name}" が2回ある`);
      cast.add(name);
    });
  }

  checkLinks(work.links, `${path}.links`, report);
}

/** 同じ作品の中で url と label が重ならないようにする */
function checkLinks(
  links: unknown,
  path: string,
  report: (path: string, message: string) => void,
): void {
  const urls = new Set<string>();
  const labels = new Set<string>();
  asArray(links).forEach((link, i) => {
    if (!isObject(link)) return;
    const { url, label } = link;
    if (typeof url === 'string') {
      // 大文字小文字や末尾の "/" の書き方だけが違うものは同じとみなす
      const key = parseUrl(url)?.href ?? url;
      if (urls.has(key)) report(`${path}[${i}].url`, `url "${url}" が2回ある`);
      urls.add(key);
    }
    if (typeof label === 'string') {
      if (labels.has(label)) report(`${path}[${i}].label`, `label "${label}" が2回ある`);
      labels.add(label);
    }
  });
}

/** どれかの作品に出ている人物の名前 */
const castNames = (data: Json): Set<unknown> =>
  new Set(
    asArray(data.works).flatMap((work) =>
      isObject(work) ? [...asArray(work.characters), ...asArray(work.surpriseCharacters)] : [],
    ),
  );

/** aliases の names は characters にある名前で、どの組とも重ならないようにする */
function checkAliases(
  data: Json,
  workIds: Set<string>,
  report: (path: string, message: string) => void,
): void {
  const characters = castNames(data);
  /** 名前と、それが最初に出た組の番号 */
  const used = new Map<string, number>();
  asArray(data.aliases).forEach((alias, i) => {
    if (!isObject(alias)) return;
    asArray(alias.names).forEach((name, j) => {
      if (typeof name !== 'string') return;
      const at = `aliases[${i}].names[${j}]`;
      if (!characters.has(name)) report(at, `人物 "${name}" がどの作品の characters にもない`);
      const first = used.get(name);
      if (first === undefined) used.set(name, i);
      else if (first === i) report(at, `人物 "${name}" が2回ある`);
      else report(at, `人物 "${name}" は aliases[${first}] にもある`);
    });
    if (typeof alias.after === 'string' && !workIds.has(alias.after)) {
      report(`aliases[${i}].after`, `作品 "${alias.after}" が見つからない`);
    }
  });
}

/**
 * id の重複、リンク切れ、書き間違いを調べる。
 * スキーマ違反があっても残りを一度に表示できるよう、形を決めつけずに読む。
 */
function checkContent(data: unknown, report: (path: string, message: string) => void): void {
  if (!isObject(data)) return;

  const workIds = collectIds(data.works, 'works', report);
  const groupIds = collectIds(data.groups, 'groups', report);
  const parentIds = collectIds(data.parents, 'parents', report);

  const checkRef = (value: unknown, known: Set<string>, path: string, kind: string) => {
    if (typeof value === 'string' && !known.has(value)) {
      report(path, `${kind} "${value}" が見つからない`);
    }
  };

  asArray(data.groups).forEach((group, i) => {
    if (isObject(group)) checkRef(group.parent, parentIds, `groups[${i}].parent`, '親');
  });

  asArray(data.works).forEach((work, i) => {
    if (!isObject(work)) return;
    checkWork(work, `works[${i}]`, report);
    checkRef(work.group, groupIds, `works[${i}].group`, 'グループ');
    asArray(work.prerequisites).forEach((id, j) => {
      checkRef(id, workIds, `works[${i}].prerequisites[${j}]`, '作品');
    });
  });

  checkAliases(data, workIds, report);

  if (isObject(data.people)) {
    const cast = castNames(data);
    for (const [name, person] of Object.entries(data.people)) {
      const path = `people["${name}"]`;
      if (!cast.has(name)) report(path, `人物 "${name}" がどの作品にも出ていない`);
      if (!isObject(person)) continue;
      asArray(person.aka).forEach((aka, i) => {
        if (!isObject(aka)) return;
        if (aka.ja === name) report(`${path}.aka[${i}].ja`, '人物の名前と同じ');
        if (aka.after != null) checkRef(aka.after, workIds, `${path}.aka[${i}].after`, '作品');
      });
    }
  }

  if (!isObject(data.defaults)) return;
  asArray(data.defaults.watched).forEach((id, i) => {
    checkRef(id, workIds, `defaults.watched[${i}]`, '作品');
  });
  collectIds(data.defaults.routes, 'defaults.routes', report);
  asArray(data.defaults.routes).forEach((route, i) => {
    if (!isObject(route)) return;
    const seen = new Set<unknown>();
    asArray(route.items).forEach((item, j) => {
      if (!isObject(item) || typeof item.workId !== 'string') return;
      const at = `defaults.routes[${i}].items[${j}].workId`;
      checkRef(item.workId, workIds, at, '作品');
      if (seen.has(item.workId)) report(at, `作品 "${item.workId}" が2回ある`);
      seen.add(item.workId);
    });
  });
}

/** スキーマ、id の重複、リンク切れ、書き間違いをファイル全体で調べる */
export function checkSeries(sources: readonly SeriesSource[]): CheckResult {
  const series: Series[] = [];
  const issues: Issue[] = [];
  const seriesFiles = new Map<string, string>();

  for (const { file, data } of sources) {
    const before = issues.length;
    const report = (path: string, message: string) => {
      issues.push({ file, path, message });
    };

    const parsed = seriesSchema.safeParse(data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) report(formatPath(issue.path), issue.message);
    }

    checkContent(data, report);

    if (isObject(data) && typeof data.id === 'string') {
      const other = seriesFiles.get(data.id);
      if (other === undefined) seriesFiles.set(data.id, file);
      else report('id', `シリーズ id "${data.id}" が ${other} と重複している`);
    }

    if (parsed.success && issues.length === before) series.push(parsed.data);
  }

  return { series, issues };
}
