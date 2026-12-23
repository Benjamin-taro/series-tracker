import { describe, expect, it } from 'vitest';
import { countChars, limitName, ROUTE_NAME_MAX } from './routeName';

const a = (n: number) => 'あ'.repeat(n);

describe('ルート名の上限', () => {
  it('絵文字と結合文字は、見た目の1文字を1字と数える', () => {
    expect(countChars('👨‍👩‍👧‍👦🇯🇵が')).toBe(3);
    expect(countChars('か\u3099')).toBe(1);
  });

  it('50字までは通し、超えた分は切る。絵文字は途中で割らない', () => {
    expect(limitName('', a(ROUTE_NAME_MAX))).toEqual({ text: a(50), caret: null });
    expect(limitName(a(50), `${a(50)}い`).text).toBe(a(50));
    const family = '👨‍👩‍👧‍👦';
    expect(limitName(a(49), `${a(49)}${family}${family}`).text).toBe(`${a(49)}${family}`);
  });

  it('途中に足した分を削り、後ろの文字は残す', () => {
    const before = `${a(48)}末`;
    const result = limitName(before, `${a(10)}一二三${a(38)}末`);
    expect(result.text).toBe(`${a(10)}一${a(38)}末`);
    expect(result.caret).toBe(11);
  });

  it('長い名前は削らない。短くはできるが、増やせない', () => {
    const long = a(60);
    expect(limitName(long, long).text).toBe(long);
    expect(limitName(long, a(59)).text).toBe(a(59));
    expect(limitName(long, `${long}い`).text).toBe(long);
    expect(limitName(long, `い${a(59)}`).text).toBe(`い${a(59)}`);
  });

  it('上限ちょうどの置き換えは通し、結合文字を足して字数が変わらない入力も通す', () => {
    expect(limitName(a(50), `${a(49)}い`).text).toBe(`${a(49)}い`);
    const voiced = `${'か'.repeat(50)}\u3099`;
    expect(limitName('か'.repeat(50), voiced).text).toBe(voiced);
  });

  it('空にする入力は通す', () => {
    expect(limitName(a(50), '')).toEqual({ text: '', caret: null });
  });
});
