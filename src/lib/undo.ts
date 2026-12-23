import type { WatchedEntry, WatchedMap } from '../schema';

/** 取り消しを出しておく時間 */
export const UNDO_MS = 6000;
/** キーボードでチェックしたときは、ボタンまで移る時間がかかるので長くする */
export const UNDO_KEYBOARD_MS = 20000;

/**
 * 取り消しボタンを DOM のどこに置くか。見た目の位置は画面の下のまま変えない。
 * before は消えた行があった場所（その作品の行の前）。after は詳細シートを閉じたあとに
 * フォーカスが戻る行（その作品の行の後ろ）で、行がなければ一覧より前。指定がなければ末尾。
 */
export type UndoSpot = { before: string } | { after: string };

/** 取り消せる操作 (D-012)。取り消すと未視聴に戻る */
export type Undo = {
  workId: string;
  /** 自分のチェックが書いた記録。これがそのまま残っているときだけ取り消せる */
  written: WatchedEntry;
  /** チェックしたときの世代。全体を置き換えたら取り消せなくする */
  generation: number;
  /** 詳細シートの中でチェックした。閉じるまで期限を数えない */
  waitingForSheet: boolean;
  fromKeyboard?: boolean;
  spot?: UndoSpot;
};

export const sameEntry = (a: WatchedEntry | null, b: WatchedEntry | null): boolean =>
  a === null || b === null ? a === b : a.at === b.at;

/**
 * チェックを切り替えたあと、何を取り消せるようにするかを決める。
 * 行が消えたチェックは新しいものに置き換え、同じ作品を自分で外したら引っ込める。
 * 別のタブの記録を残したとき（written が null）は、取り消しを出さない。
 */
export function nextUndo(
  current: Undo | null,
  change: {
    workId: string;
    written: WatchedEntry | null;
    generation: number;
    fromSheet: boolean;
    removesRow: boolean;
    fromKeyboard?: boolean;
    spot?: UndoSpot;
  },
): Undo | null {
  const { workId, written, generation, fromSheet, removesRow, fromKeyboard, spot } = change;
  if (removesRow && written) {
    return { workId, written, generation, waitingForSheet: fromSheet, fromKeyboard, spot };
  }
  return current?.workId === workId ? null : current;
}

export function stillStands(undo: Undo, watched: WatchedMap, generation: number): boolean {
  const now = (Object.hasOwn(watched, undo.workId) && watched[undo.workId]) || null;
  return undo.generation === generation && sameEntry(now, undo.written);
}

/** 詳細シートを閉じたら、そこから期限を数え始める。2回目からは待たない */
export function afterSheet(undo: Undo | null, sheetOpen: boolean): Undo | null {
  return undo?.waitingForSheet && !sheetOpen ? { ...undo, waitingForSheet: false } : undo;
}

/** タイマーのうち使う部分。テストでは差し替える */
type Timers = {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(id: never): void;
};

/**
 * 期限のタイマーをかける。ポインタやフォーカスが乗っている間はかけない。
 * @returns タイマーをやめる関数
 */
export function scheduleExpiry(
  undo: Undo,
  view: { sheetOpen: boolean; held: boolean },
  timers: Timers,
  onExpire: () => void,
): () => void {
  if (view.held || (undo.waitingForSheet && view.sheetOpen)) return () => {};
  const id = timers.setTimeout(onExpire, undo.fromKeyboard ? UNDO_KEYBOARD_MS : UNDO_MS);
  return () => timers.clearTimeout(id as never);
}
