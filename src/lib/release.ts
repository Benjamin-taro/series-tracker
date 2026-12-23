import type { Work } from '../schema';

/**
 * 公開日が今日より先なら「公開前」。公開日当日は公開済み。
 * @param today 端末の日付 (YYYY-MM-DD)
 */
export function isUnreleased(work: Pick<Work, 'releaseDate'>, today: string): boolean {
  return work.releaseDate > today;
}
