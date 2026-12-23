import { describe, expect, it } from 'vitest';
import { ids, sample } from '../test/sample';
import { filterSections, filterWorks, NO_FILTERS, type Filters } from './filter';
import { arrangeWorks } from './sort';

const context = { watched: { alpha: { at: null } }, routes: sample.defaults.routes };
const run = (filters: Partial<Filters>, ctx = context) =>
  ids(filterWorks(sample.works, { ...NO_FILTERS, ...filters }, ctx));

describe('フィルタ', () => {
  it('何も指定しなければ全件', () => {
    expect(run({})).toEqual(ids(sample.works));
  });

  it('未視聴のみ', () => {
    expect(run({ unwatchedOnly: true })).not.toContain('alpha');
    expect(run({ unwatchedOnly: true })).toHaveLength(6);
  });

  it('種別は複数選べる', () => {
    expect(run({ types: ['live'] })).toEqual(['charlie', 'rel-mixed']);
    expect(run({ types: ['animation', 'special'] })).toEqual(['delta', 'extra']);
  });

  it('animated_movie はアニメに入る', () => {
    const movie = { ...sample.works[0]!, type: 'animated_movie' as const };
    const filters: Filters = { ...NO_FILTERS, types: ['animation'] };
    expect(filterWorks([movie], filters, context)).toHaveLength(1);
  });

  it('本編のみ', () => {
    expect(run({ mainOnly: true })).toEqual(['alpha', 'bravo', 'charlie', 'delta']);
  });

  it('ルート内のみ。どれかのルートにあれば出し、任意の項目も含む', () => {
    expect(run({ routeOnly: true })).toEqual(['alpha', 'bravo', 'charlie']);
    const two = [...context.routes, { id: 'r2', name: '2', items: [{ workId: 'extra' }] }];
    expect(run({ routeOnly: true }, { ...context, routes: two })).toContain('extra');
    expect(run({ routeOnly: true }, { ...context, routes: [] })).toEqual([]);
  });

  it('4種類を組み合わせる', () => {
    expect(
      run({ unwatchedOnly: true, types: ['movie'], mainOnly: true, routeOnly: true }),
    ).toEqual(['bravo']);
  });

  it('空になった区切りは落とす', () => {
    const sections = filterSections(
      arrangeWorks(sample, 'group'),
      { ...NO_FILTERS, types: ['live'] },
      context,
    );
    expect(sections.map((s) => s.kind)).toEqual(['group', 'related']);
  });
});
