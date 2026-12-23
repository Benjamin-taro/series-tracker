import { join } from 'node:path';
import { checkSeries, type Issue, type SeriesSource } from '../src/lib/integrity';

export type ValidateIO = {
  /** フォルダ直下のファイル名。フォルダがなければ例外を投げる */
  listFiles: (dir: string) => string[];
  readFile: (path: string) => string;
  log: (line: string) => void;
  error: (line: string) => void;
};

const formatIssue = ({ file, path, message }: Issue) =>
  `${file}: ${path === '' ? '(全体)' : path}: ${message}`;

/** 終了コードを返す */
export function runValidate(dir: string, io: ValidateIO): number {
  let names: string[];
  try {
    names = io.listFiles(dir);
  } catch (e) {
    io.error(`フォルダを読めない: ${dir} (${(e as Error).message})`);
    return 1;
  }

  const files = names.filter((name) => name.endsWith('.json')).sort();
  if (files.length === 0) {
    io.log(`JSON がないので、調べるものはない: ${dir}`);
    return 0;
  }

  const sources: SeriesSource[] = [];
  const issues: Issue[] = [];
  for (const file of files) {
    try {
      sources.push({ file, data: JSON.parse(io.readFile(join(dir, file))) });
    } catch (e) {
      issues.push({ file, path: '', message: `JSON として読めない: ${(e as Error).message}` });
    }
  }
  issues.push(...checkSeries(sources).issues);

  if (issues.length > 0) {
    for (const issue of issues) io.error(formatIssue(issue));
    io.error(`${issues.length} 件の問題がある（${files.length} ファイル）`);
    return 1;
  }
  io.log(`問題なし（${files.length} ファイル）`);
  return 0;
}
