/** URL のハッシュ: #/<シリーズid> と #/<シリーズid>/work/<作品id> (DESIGN §5) */
export type HashRoute = {
  seriesId: string;
  /** 詳細を開いている作品。一覧だけなら null */
  workId: string | null;
};

type KnownSeries = { id: string; works: readonly { id: string }[] };

export function formatHash({ seriesId, workId }: HashRoute): string {
  return workId === null ? `#/${seriesId}` : `#/${seriesId}/work/${workId}`;
}

/**
 * ハッシュを解釈する。ハッシュなしや知らないシリーズは先頭のシリーズ、
 * 知らない作品や余計な部分があるものは一覧にする。シリーズが1件もなければ null。
 */
export function parseHash(hash: string, series: readonly KnownSeries[]): HashRoute | null {
  const first = series[0];
  if (!first) return null;

  const [seriesId, kind, workId, ...rest] = hash.replace(/^#\/?/, '').split('/');
  const found = series.find((s) => s.id === seriesId);
  if (!found) return { seriesId: first.id, workId: null };

  const known = kind === 'work' && rest.length === 0 && found.works.some((w) => w.id === workId);
  return { seriesId: found.id, workId: known ? (workId ?? null) : null };
}
