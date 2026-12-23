import { z } from 'zod';
import { dateSchema } from './common';
import { routeSchema } from './route';

/** localStorage とエクスポートファイルで共通の形 (ARCHITECTURE §3.3) */
export const STORAGE_KEY = 'series-tracker:v1';

export const watchedEntrySchema = z.strictObject({
  /** 観た日。初期状態で視聴済みにした作品はわからないので null */
  at: dateSchema.nullable(),
});

export const savedStateSchema = z.strictObject({
  version: z.literal(1),
  watched: z.record(z.string(), z.record(z.string(), watchedEntrySchema)),
  routes: z.record(z.string(), z.array(routeSchema)),
  seeded: z.array(z.string()),
  settings: z.strictObject({
    hideSpoilers: z.boolean(),
  }),
});

export type WatchedEntry = z.infer<typeof watchedEntrySchema>;
export type SavedState = z.infer<typeof savedStateSchema>;
/** 1シリーズ分の視聴記録。キーは作品 id */
export type WatchedMap = SavedState['watched'][string];
