import { describe, expect, it } from 'vitest';
import { savedStateSchema } from '../schema';
import { sample } from '../test/sample';
import { createInitialState, routesOf, toggleWatched, watchedOf } from './state';

describe('createInitialState', () => {
  const state = createInitialState([sample]);

  it('保存する形に合う', () => {
    expect(savedStateSchema.parse(state)).toEqual(state);
  });

  it('defaults の視聴済みとルートを入れ、ネタバレ設定は有効', () => {
    expect(Object.keys(watchedOf(state, sample.id))).toEqual(sample.defaults.watched);
    expect(routesOf(state, sample.id)).toEqual(sample.defaults.routes);
    expect(state.seeded).toEqual([sample.id]);
    expect(state.settings.hideSpoilers).toBe(true);
  });

  it('知らないシリーズは空', () => {
    expect(watchedOf(state, 'unknown')).toEqual({});
    expect(routesOf(state, 'unknown')).toEqual([]);
  });
});

describe('toggleWatched', () => {
  const state = createInitialState([sample]);

  it('今日の日付で視聴済みにし、もう一度で外す', () => {
    const on = toggleWatched(state, sample.id, 'new-work', '2026-12-23');
    expect(watchedOf(on, sample.id)['new-work']).toEqual({ at: '2026-12-23' });
    const off = toggleWatched(on, sample.id, 'new-work', '2026-12-24');
    expect(watchedOf(off, sample.id)).toEqual(watchedOf(state, sample.id));
  });

  it('元の状態を書き換えない', () => {
    const before = structuredClone(state);
    toggleWatched(state, sample.id, 'new-work', '2026-12-23');
    expect(state).toEqual(before);
  });
});
