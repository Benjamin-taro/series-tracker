import { describe, expect, it } from 'vitest';
import { isUnreleased } from './release';

describe('公開前の判定', () => {
  const work = { releaseDate: '2026-12-18' };

  it('公開日が今日より先なら公開前', () => {
    expect(isUnreleased(work, '2026-12-17')).toBe(true);
  });

  it('公開日当日と後は公開前ではない', () => {
    expect(isUnreleased(work, '2026-12-18')).toBe(false);
    expect(isUnreleased(work, '2027-01-01')).toBe(false);
  });
});
