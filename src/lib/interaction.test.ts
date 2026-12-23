import { describe, expect, it, vi } from 'vitest';
import { opensElsewhere } from './click';
import { watchToday } from './date';
import { neighborAfterRemoval } from './focus';

describe('neighborAfterRemoval', () => {
  it('次の行、末尾なら前の行、1件だけなら null', () => {
    expect(neighborAfterRemoval(['a', 'b', 'c'], 'b')).toBe('c');
    expect(neighborAfterRemoval(['a', 'b', 'c'], 'c')).toBe('b');
    expect(neighborAfterRemoval(['a'], 'a')).toBeNull();
    expect(neighborAfterRemoval(['a'], 'z')).toBeNull();
  });
});

describe('opensElsewhere', () => {
  const plain = { metaKey: false, ctrlKey: false, shiftKey: false };

  it('修飾キーがあるときだけ true', () => {
    expect(opensElsewhere(plain)).toBe(false);
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey'] as const) {
      expect(opensElsewhere({ ...plain, [key]: true })).toBe(true);
    }
  });
});

describe('watchToday', () => {
  it('見える状態に戻ったときだけ日付を取り直し、解除できる', () => {
    let listener = () => {};
    const source = {
      visibilityState: 'hidden',
      addEventListener: (_type: 'visibilitychange', next: () => void) => {
        listener = next;
      },
      removeEventListener: vi.fn(),
    };
    const onToday = vi.fn();
    const stop = watchToday(source, () => '2026-12-24', onToday);

    listener();
    expect(onToday).not.toHaveBeenCalled();
    source.visibilityState = 'visible';
    listener();
    expect(onToday).toHaveBeenCalledWith('2026-12-24');
    stop();
    expect(source.removeEventListener).toHaveBeenCalledWith('visibilitychange', listener);
  });
});
