import { savedStateSchema, STORAGE_KEY, type SavedState } from '../schema';

/** localStorage のうち使う部分。テストでは差し替える */
export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type ParseFailure = 'broken' | 'unknown-version';

export type ParseResult = { ok: true; state: SavedState } | { ok: false; reason: ParseFailure };

/** 保存した文字列と、読み込んだファイルの中身を解釈する */
export function parseSavedState(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, reason: 'broken' };
  }
  const parsed = savedStateSchema.safeParse(data);
  if (parsed.success) return { ok: true, state: parsed.data };

  const version =
    typeof data === 'object' && data !== null && 'version' in data ? data.version : undefined;
  const unknown = typeof version === 'number' && version !== 1;
  return { ok: false, reason: unknown ? 'unknown-version' : 'broken' };
}

/**
 * 読めなかった文字列を空いているキーに退避する。前の退避は上書きしない。
 * 同じ中身がすでにあれば増やさない。
 * @returns 退避先のキー。退避できなければ null
 */
export function backUp(storage: StorageLike, raw: string): string | null {
  try {
    for (let n = 1; ; n++) {
      const key = n === 1 ? `${STORAGE_KEY}:backup` : `${STORAGE_KEY}:backup-${n}`;
      const existing = storage.getItem(key);
      if (existing === raw) return key;
      if (existing !== null) continue;
      storage.setItem(key, raw);
      return key;
    }
  } catch {
    return null;
  }
}
