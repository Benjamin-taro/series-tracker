import type { Canon, WorkType } from '../schema';
import type { TypeCategory } from '../lib/filter';

export const TYPE_LABEL: Record<WorkType, string> = {
  movie: '映画',
  live_series: '実写ドラマ',
  animated_series: 'アニメ',
  animated_movie: 'アニメ映画',
  special: '特別編',
};

export const TYPE_COLOR: Record<WorkType, string> = {
  movie: 'text-movie',
  live_series: 'text-live',
  animated_series: 'text-animation',
  animated_movie: 'text-animation',
  special: 'text-special',
};

export const CATEGORY_LABEL: Record<TypeCategory, string> = {
  movie: '映画',
  live: '実写ドラマ',
  animation: 'アニメ',
  special: '特別編',
};

export const CANON_LABEL: Record<Canon, string> = {
  main: '本編',
  related: '関連作',
  non_canon: '非正史',
};

export const OTHER_WORLD_LABEL = '別の世界が舞台';
