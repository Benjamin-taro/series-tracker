import { parseUrl } from '../lib/url';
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
  /** 時間の流れの外が舞台 (D-028) */
  outOfTime: z.boolean().optional(),
});

/**
 * https の URL だけを通す。javascript: などを画面に出さないための検査。
 * URL は "https:example.com" や前後の空白も受け付けるので、書き方も見る。
 */
const httpsUrlSchema = z.string().superRefine((value, context) => {
  const message = !/^https:\/\/\S+$/i.test(value)
    ? 'url は https:// で始める'
    : parseUrl(value)
      ? null
      : 'https の URL として読めない';
  if (message) context.addIssue({ code: 'custom', message });
});

export const linkSchema = z.strictObject({
  label: z.string().min(1),
  url: httpsUrlSchema,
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
  /** 予告編ではわからない出演。この作品を観るまで、本数にも一覧にも出さない (D-024) */
  surpriseCharacters: z.array(z.string().min(1)).default([]),
  positioning: z.string(),
  prerequisites: z.array(idSchema),
  canon: canonSchema,
  relatedNote: z.string().nullable(),
  links: z.array(linkSchema).default([]),
  /** 主な舞台が本編と別の世界 (D-021) */
  otherWorld: z.boolean().default(false),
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

/** 作品によって名前が違う同じ人物 (ARCHITECTURE §3.1) */
export const aliasSchema = z.strictObject({
  /** 先頭を画面に出す */
  names: z.array(z.string().min(1)).min(2, 'names は2つ以上書く'),
  /** この作品を観るまでは別の人物として扱う。null ならいつでもつなぐ */
  after: idSchema.nullable(),
});

/** 人物の英語名と、本名や別名 (D-025) */
export const personSchema = z.strictObject({
  en: z.string().min(1),
  aka: z
    .array(
      z.strictObject({
        kind: z.enum(['real', 'other', 'host']),
        ja: z.string().min(1),
        en: z.string().min(1),
        /** この作品を観るまで出さない。省略か null ならいつでも出す */
        after: idSchema.nullable().default(null),
      }),
    )
    .default([]),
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
  aliases: z.array(aliasSchema).default([]),
  /** 鍵は characters と surpriseCharacters の名前 */
  people: z.record(z.string().min(1), personSchema).default({}),
  works: z.array(workSchema),
  defaults: z.strictObject({
    watched: z.array(idSchema),
    routes: z.array(routeSchema),
  }),
});

export type WorkType = z.infer<typeof workTypeSchema>;
export type Canon = z.infer<typeof canonSchema>;
export type Work = z.infer<typeof workSchema>;
export type Alias = z.infer<typeof aliasSchema>;
export type Person = z.infer<typeof personSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Parent = z.infer<typeof parentSchema>;
export type Series = z.infer<typeof seriesSchema>;
