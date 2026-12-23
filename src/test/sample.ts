import { seriesSchema, type Work } from '../schema';
import raw from './fixtures/valid/sample.json';

export const sample = seriesSchema.parse(raw);

export const ids = (works: readonly Work[]) => works.map((w) => w.id);
