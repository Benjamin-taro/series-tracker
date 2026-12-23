import { describe, expect, it } from 'vitest';
import { savedStateSchema } from '../schema';
import { sample } from '../test/sample';
import { createInitialState, routesOf, seedState, setWatched, watchedOf } from './state';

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

describe('seedState', () => {
  const added = { ...sample, id: 'added' };

  it('seeded にないシリーズだけに初期値を入れる', () => {
    const emptied = setWatched(createInitialState([sample]), sample.id, sample.defaults.watched[0]!, null);
    const next = seedState(emptied, [sample, added]);
    expect(watchedOf(next, sample.id)).toEqual(watchedOf(emptied, sample.id));
    expect(Object.keys(watchedOf(next, added.id))).toEqual(added.defaults.watched);
    expect(next.seeded).toEqual([sample.id, added.id]);
    expect(seedState(next, [sample, added])).toBe(next);
  });

  it('seeded になくても、すでにある記録は上書きしない', () => {
    const state = setWatched(createInitialState([]), added.id, 'mine', { at: '2026-01-02' });
    const next = seedState(state, [added]);
    expect(watchedOf(next, added.id)).toEqual({ mine: { at: '2026-01-02' } });
    expect(routesOf(next, added.id)).toEqual(added.defaults.routes);
  });

  it('データにないシリーズの記録は残す', () => {
    const state = setWatched(createInitialState([]), 'gone', 'w', { at: null });
    expect(watchedOf(seedState(state, [sample]), 'gone')).toEqual({ w: { at: null } });
  });

  it('constructor という名前のシリーズや作品でも壊れない', () => {
    const state = createInitialState([]);
    expect(watchedOf(state, 'constructor')).toEqual({});
    expect(routesOf(state, 'constructor')).toEqual([]);
    const next = setWatched(state, 'constructor', 'constructor', { at: null });
    expect(Object.keys(watchedOf(next, 'constructor'))).toEqual(['constructor']);
  });
});

describe('setWatched', () => {
  const state = createInitialState([sample]);

  it('記録を入れ、null で外す。元の状態は書き換えない', () => {
    const before = structuredClone(state);
    const on = setWatched(state, sample.id, 'new-work', { at: '2026-12-23' });
    expect(watchedOf(on, sample.id)['new-work']).toEqual({ at: '2026-12-23' });
    expect(watchedOf(setWatched(on, sample.id, 'new-work', null), sample.id)).toEqual(
      watchedOf(state, sample.id),
    );
    expect(state).toEqual(before);
  });
});
