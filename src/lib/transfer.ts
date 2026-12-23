import type { SavedState, Series } from '../schema';
import { routesOf, seedState, watchedOf } from './state';
import { parseSavedState, type Backup } from './storage';

/** エクスポートするファイル。中身は保存形式と同じ */
export function exportFile(state: SavedState, today: string) {
  return { name: `series-tracker-${today}.json`, text: `${JSON.stringify(state, null, 2)}\n` };
}

/** 退避したデータを保存するファイル。壊れていることがあるので、中身は変えず .txt にする */
export function backupFile(backup: Backup, today: string) {
  return { name: `series-tracker-backup-${backup.number}-${today}.txt`, text: backup.raw };
}

export type ImportResult = { ok: true; state: SavedState } | { ok: false; message: string };

const IMPORT_ERROR = {
  broken: 'このファイルは読み込めません。エクスポートで作った JSON ファイルを選んでください。',
  'unknown-version':
    'このファイルは、このサイトが知らない新しい形式です。ページを再読み込みしてから、もう一度試してください。',
  unreadable: 'ファイルを開けませんでした。もう一度選んでください。',
  'duplicate-route':
    'このファイルは読み込めません。同じシリーズの中に、id が重なっているルートがあります。',
};

/** 重なっていると、どちらを編集するのかが決まらない */
const hasDuplicateRouteId = (state: SavedState) =>
  Object.values(state.routes).some((routes) => new Set(routes.map((r) => r.id)).size < routes.length);

/** 選んだファイルを読んで検証する。File をそのまま渡せる */
export async function readImport(file: { text(): Promise<string> }): Promise<ImportResult> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, message: IMPORT_ERROR.unreadable };
  }
  const parsed = parseSavedState(text);
  if (!parsed.ok) return { ok: false, message: IMPORT_ERROR[parsed.reason] };
  if (hasDuplicateRouteId(parsed.state)) {
    return { ok: false, message: IMPORT_ERROR['duplicate-route'] };
  }
  return parsed;
}

export type SeriesSummary = {
  seriesId: string;
  /** いまのデータにないシリーズは null */
  title: string | null;
  watched: { now: number; next: number };
  routes: { now: number; next: number };
};

/** 置き換える前に見せる要約。読み込んだあとに実際になる件数を出す */
export function summarizeImport(
  series: readonly Series[],
  now: SavedState,
  incoming: SavedState,
): SeriesSummary[] {
  const next = seedState(incoming, series);
  const titles = new Map(series.map((s) => [s.id, s.title]));
  const ids = new Set([
    ...titles.keys(),
    ...[now, next].flatMap((s) => [...Object.keys(s.watched), ...Object.keys(s.routes)]),
  ]);
  const watchedCount = (state: SavedState, id: string) => Object.keys(watchedOf(state, id)).length;

  return [...ids].map((seriesId) => ({
    seriesId,
    title: titles.get(seriesId) ?? null,
    watched: { now: watchedCount(now, seriesId), next: watchedCount(next, seriesId) },
    routes: { now: routesOf(now, seriesId).length, next: routesOf(next, seriesId).length },
  }));
}
