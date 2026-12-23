import { describe, expect, it } from 'vitest';
import { savedStateSchema } from './state';

const state = {
  version: 1,
  watched: { sample: { alpha: { at: '2026-12-23' }, bravo: { at: null } } },
  routes: {
    sample: [{ id: 'r', name: 'r', items: [{ workId: 'alpha', optional: true, note: 'n' }] }],
  },
  seeded: ['sample'],
  settings: { hideSpoilers: true },
};

describe('保存状態のスキーマ', () => {
  it('ARCHITECTURE §3.3 の形を通し、内容を変えない', () => {
    expect(savedStateSchema.parse(state)).toEqual(state);
  });

  it('形の合わないものは通さない', () => {
    for (const bad of [
      { ...state, version: 2 },
      { ...state, settings: {} },
      { ...state, watched: { sample: { alpha: { at: 'yesterday' } } } },
      { ...state, unknown: 1 },
    ]) {
      expect(savedStateSchema.safeParse(bad).success).toBe(false);
    }
  });
});
