import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextUndo, scheduleExpiry, UNDO_KEYBOARD_MS, type Undo } from './undo';

const check = (fromKeyboard: boolean): Undo =>
  nextUndo(null, {
    workId: 'x',
    written: { at: null },
    generation: 0,
    fromSheet: false,
    removesRow: true,
    fromKeyboard,
  })!;

describe('取り消しを出しておく時間', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    [true, 20000],
    [false, 6000],
  ])('キーボードが %s なら %i ミリ秒', (fromKeyboard, ms) => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    scheduleExpiry(check(fromKeyboard), { sheetOpen: false, held: false }, globalThis, onExpire);
    vi.advanceTimersByTime(ms - 1);
    expect(onExpire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it('キーボードでも、乗っている間は消さない', () => {
    vi.useFakeTimers();
    const onExpire = vi.fn();
    scheduleExpiry(check(true), { sheetOpen: false, held: true }, globalThis, onExpire);
    vi.advanceTimersByTime(UNDO_KEYBOARD_MS * 2);
    expect(onExpire).not.toHaveBeenCalled();
  });
});
