// 作品の id は視聴記録のキーなので、公開したら変えたり消したりしない（DESIGN §5）。
// 作品を足したときは、公開する前に publishedIds.json にも足す。
import { describe, expect, it } from 'vitest';
import published from '../test/publishedIds.json';
import mcu from '../data/mcu.json';
import starwars from '../data/starwars.json';

const current = Object.fromEntries([mcu, starwars].map((s) => [s.id, s.works.map((w) => w.id)]));

describe('公開した作品の id', () => {
  it.each(Object.entries(published))('%s: 記録した id と同じ', (seriesId, ids) => {
    expect([...(current[seriesId] ?? [])].sort()).toEqual([...ids].sort());
  });
});
