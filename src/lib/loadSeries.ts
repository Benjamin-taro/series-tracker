import { checkSeries, type CheckResult } from './integrity';

/** import.meta.glob の結果（パス → JSON の中身）からシリーズを読み込む */
export function loadSeries(modules: Record<string, unknown>): CheckResult {
  const sources = Object.keys(modules)
    .sort()
    .map((path) => ({ file: path.split('/').pop() ?? path, data: modules[path] }));
  return checkSeries(sources);
}
