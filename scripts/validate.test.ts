import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'series-tracker-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const validate = (...args: string[]) =>
  spawnSync(
    process.execPath,
    [join(root, 'node_modules/tsx/dist/cli.mjs'), join(root, 'scripts/validate.ts'), ...args],
    { cwd: root, encoding: 'utf8' },
  );

describe('npm run validate', () => {
  it('正しいデータは終了コード 0', () => {
    const result = validate('src/test/fixtures/valid');
    expect(result.status).toBe(0);
  });

  it('壊れたデータは終了コード 1 で、ファイル名と場所を出す', () => {
    const result = validate('src/test/fixtures/broken');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('sample.json: works[2].prerequisites[0]');
  });

  it('JSON の文法エラーは終了コード 1', () => {
    writeFileSync(join(temp, 'bad.json'), '{ "id": ');
    const result = validate(temp);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('bad.json');
  });

  it('ないフォルダは終了コード 1', () => {
    expect(validate(join(temp, 'nope')).status).toBe(1);
  });

  it('JSON が1件もなければ知らせて終了コード 0', () => {
    const empty = mkdtempSync(join(temp, 'empty-'));
    const result = validate(empty);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('JSON がない');
  });
});
