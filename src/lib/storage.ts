import { savedStateSchema, STORAGE_KEY, type SavedState } from '../schema';

/** localStorage のうち使う部分。テストでは差し替える */
export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  /** 退避したデータを探すのに使う。localStorage にはある */
  readonly length?: number;
  key?(index: number): string | null;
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

export type Backup = {
  key: string;
  /** 1 は :backup、2 以降は :backup-2 … */
  number: number;
  /** 退避した文字列そのまま */
  raw: string;
};

const BACKUP_KEY = new RegExp(`^${STORAGE_KEY}:backup(?:-([2-9]|[1-9]\\d+))?$`);

/** 退避したデータを番号順に返す。途中の番号が抜けていても拾う。触れない環境では空 */
export function listBackups(storage: StorageLike | null): Backup[] {
  try {
    const found: Backup[] = [];
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const key = storage?.key?.(i);
      const match = key ? BACKUP_KEY.exec(key) : null;
      if (!key || !match) continue;
      const raw = storage?.getItem(key) ?? null;
      if (raw !== null) found.push({ key, number: Number(match[1] ?? 1), raw });
    }
    return found.sort((a, b) => a.number - b.number);
  } catch {
    return [];
  }
}
