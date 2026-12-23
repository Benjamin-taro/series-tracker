import { describe, expect, it } from 'vitest';
import { limitName } from './routeName';

const a = (n: number) => 'あ'.repeat(n);

/** previous の先頭に text を足した直後。カーソルは足した文字の右にある */
const prepend = (previous: string, text: string) =>
  limitName(previous, text + previous, { cursor: text.length });

describe('カーソルより後ろの文字は消さない', () => {
  it('足した文字の先頭が、右の文字と同じ', () => {
    const before = `東京${a(47)}`;
    expect(prepend(before, '東大')).toEqual({ text: `東${before}`, caret: 1 });
  });

  it('48字に4字を足すと、入る2字だけ残る', () => {
    const before = `東京${a(46)}`;
    expect(prepend(before, '東大阪市')).toEqual({ text: `東大${before}`, caret: 2 });
  });

  it('後ろと同じ文字を途中に足しても、削るのは足した分だけ', () => {
    const before = `${a(10)}BC${a(38)}`;
    const next = `${a(10)}BCBC${a(38)}`;
    expect(limitName(before, next, { cursor: 12 })).toEqual({ text: before, caret: 10 });
  });
});
