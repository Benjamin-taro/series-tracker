/** ルート名の入力の上限。保存済みの長い名前は削らない */
export const ROUTE_NAME_MAX = 50;

type Split = (text: string) => string[];

/**
 * 文字列を1字ずつに分ける。絵文字や結合文字は、見た目の1文字を1字にする。
 * Intl.Segmenter がないブラウザ（Firefox 124 以前）では、コードポイントで分ける。
 */
export function createSplit(Segmenter: typeof Intl.Segmenter | undefined): Split {
  if (!Segmenter) return (text) => Array.from(text);
  const segmenter = new Segmenter('ja', { granularity: 'grapheme' });
  return (text) => Array.from(segmenter.segment(text), (s) => s.segment);
}

const chars = createSplit(Intl.Segmenter);

export const countChars = (text: string, split: Split = chars): number => split(text).length;

/**
 * previous を next に書き換える入力を、上限に収める。今回足した部分の後ろから削るので、
 * もとからある文字は消えない。previous がすでに上限より長ければ、その長さまでは認める。
 * cursor は入力直後のカーソル位置。そこより後ろは今回足した文字ではないので、先に残す。
 * これがないと、足した文字と右の文字が同じときに、どこに足したかを取り違える。
 * @returns 収めた文字列と、削ったときのカーソル位置（削らなければ null）
 */
export function limitName(
  previous: string,
  next: string,
  { cursor, split = chars }: { cursor?: number; split?: Split } = {},
): { text: string; caret: number | null } {
  const before = split(previous);
  const after = split(next);
  const max = Math.max(ROUTE_NAME_MAX, before.length);
  if (after.length <= max) return { text: next, caret: null };

  const shorter = Math.min(before.length, after.length);
  const rest = cursor === undefined ? undefined : split(next.slice(cursor)).length;
  let head = 0;
  let tail = 0;
  const growTail = (limit: number) => {
    while (tail < limit && before[before.length - 1 - tail] === after[after.length - 1 - tail]) {
      tail++;
    }
  };
  // カーソルがわかれば後ろから、わからなければ前から決める
  if (rest !== undefined) growTail(Math.min(rest, shorter));
  const headLimit = Math.min(shorter - tail, after.length - (rest ?? 0));
  while (head < headLimit && before[head] === after[head]) head++;
  if (rest === undefined) growTail(shorter - head);

  const added = after.slice(head, after.length - tail);
  const kept = after.slice(0, head).join('') + added.slice(0, max - head - tail).join('');
  return { text: kept + after.slice(after.length - tail).join(''), caret: kept.length };
}
