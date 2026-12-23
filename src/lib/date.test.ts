import { describe, expect, it } from 'vitest';
import { formatDateJa, toLocalDate, yearOf } from './date';

describe('date', () => {
  it('端末の現地日付にする', () => {
    expect(toLocalDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(toLocalDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('表示の形にする', () => {
    expect(formatDateJa('2008-05-02')).toBe('2008年5月2日');
    expect(yearOf('2008-05-02')).toBe('2008');
  });
});
