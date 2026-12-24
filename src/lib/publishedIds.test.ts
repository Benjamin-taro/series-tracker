// 作品の id は視聴記録のキーなので、公開したら変えたり消したりしない（DESIGN §5）。
// 作品やシリーズを足したときは、公開する前に publishedIds.json にも足す。
import { describe, expect, it } from 'vitest';
import publishedIds from '../test/publishedIds.json';
import { loadSeries } from './loadSeries';

const { series } = loadSeries(import.meta.glob('../data/*.json', { eager: true, import: 'default' }));
const published: Record<string, string[]> = publishedIds;

describe('公開した作品の id', () => {
  it('シリーズの id が記録と同じ', () => {
    expect(series.map((s) => s.id).sort()).toEqual(Object.keys(published).sort());
  });

  it.each(series.map((s) => [s.id, s.works.map((w) => w.id)] as const))(
    '%s: 作品の id が記録と同じ',
    (seriesId, ids) => {
      expect([...ids].sort()).toEqual([...(published[seriesId] ?? [])].sort());
    },
  );
});
