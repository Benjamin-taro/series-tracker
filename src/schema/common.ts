import { z } from 'zod';
import './messages';

/** 英小文字・数字・ハイフンの id */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id は英小文字・数字・ハイフンで書く');

/** YYYY-MM-DD。存在しない日付は通さない */
export const dateSchema = z.iso.date({
  error: (issue) => (issue.code === 'invalid_format' ? '日付は YYYY-MM-DD で書く' : undefined),
});
