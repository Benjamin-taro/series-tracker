import { z } from 'zod';
import { dateSchema, idSchema } from './common';
import { routeSchema } from './route';

export const workTypeSchema = z.enum([
  'movie',
  'live_series',
  'animated_series',
  'animated_movie',
  'special',
]);

export const canonSchema = z.enum(['main', 'related', 'non_canon']);

export const timelineSchema = z.strictObject({
  order: z.number().int(),
  label: z.string().min(1),
  note: z.string().nullable().optional(),
});

export const workSchema = z.strictObject({
  id: idSchema,
  titleJa: z.string().min(1),
  titleOriginal: z.string().min(1),
  type: workTypeSchema,
  season: z.number().int().positive().nullable(),
  releaseDate: dateSchema,
  releaseDateJp: dateSchema.nullable(),
  runtimeMinutes: z.number().int().positive().nullable(),
  episodes: z.number().int().positive().nullable(),
  group: idSchema.nullable(),
  timeline: timelineSchema.nullable(),
  characters: z.array(z.string().min(1)),
  positioning: z.string(),
  prerequisites: z.array(idSchema),
  canon: canonSchema,
  relatedNote: z.string().nullable(),
});

export const groupSchema = z.strictObject({
  id: idSchema,
  label: z.string().min(1),
  parent: idSchema.nullable().optional(),
});

export const parentSchema = z.strictObject({
  id: idSchema,
  label: z.string().min(1),
});

export const seriesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: idSchema,
  title: z.string().min(1),
  timelineLabel: z.string().min(1),
  grouping: z.strictObject({
    label: z.string().min(1),
    parentLabel: z.string().min(1).nullable().optional(),
  }),
  groups: z.array(groupSchema),
  parents: z.array(parentSchema).default([]),
  works: z.array(workSchema),
  defaults: z.strictObject({
    watched: z.array(idSchema),
    routes: z.array(routeSchema),
  }),
});

export type WorkType = z.infer<typeof workTypeSchema>;
export type Canon = z.infer<typeof canonSchema>;
export type Work = z.infer<typeof workSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Parent = z.infer<typeof parentSchema>;
export type Series = z.infer<typeof seriesSchema>;
