import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runValidate } from './runValidate';

const arg = process.argv[2];
const dir = arg ? resolve(arg) : fileURLToPath(new URL('../src/data', import.meta.url));

process.exitCode = runValidate(dir, {
  listFiles: (path) => readdirSync(path),
  readFile: (path) => readFileSync(path, 'utf8'),
  log: (line) => console.log(line),
  error: (line) => console.error(line),
});
