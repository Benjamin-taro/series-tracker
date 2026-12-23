import { STORAGE_KEY, type SavedState, type Series, type WatchedEntry } from '../schema';
import {
  addRouteItem,
  createRoute,
  deleteRoute,
  moveRouteItem,
  removeRouteItem,
  renameRoute,
  routeIdSeed,
  setItemNote,
  setItemOptional,
  uniqueRouteId,
  type Direction,
} from './routes';
import { createInitialState, entryOf, routesOf, seedState, setWatched } from './state';
import { sameEntry } from './undo';
import { backUp, listBackups, parseSavedState, type ParseFailure, type StorageLike } from './storage';

/** いま保存できていない理由。解消するまで画面に出し続ける */
export type SaveProblem = 'unavailable' | 'write-failed' | 'backup-failed' | 'newer-version';

/** 読めないデータを退避したという知らせ */
export type Recovery = {
  backupKey: string;
  reason: ParseFailure;
  /** load は初期状態で始めた。running はこのタブの内容で保存し直した */
  when: 'load' | 'running';
};

export type Snapshot = {
  state: SavedState;
  problem: SaveProblem | null;
  recovery: Recovery | null;
  /** インポートや初期化で全体を置き換えるたびに増える */
  generation: number;
};

type Change = (state: SavedState) => SavedState;

/** 全部置き換えた結果。memory は保存できない環境で画面だけ、failed は取りやめ */
export type ReplaceResult = 'saved' | 'memory' | 'failed';

type Options = {
  /** localStorage が使えない環境では null */
  storage: StorageLike | null;
  series: readonly Series[];
  getToday: () => string;
  /** ルートの id を作る乱数 */
  random?: () => number;
};

/**
 * 視聴状態の置き場。変更のたびに保存先を読み直してから書くので、
 * 別のタブの変更を古い状態で上書きしない。
 * 作るだけでは何も書き込まない（StrictMode で2回作られてもよい）。書き込みは start() から。
 */
export function createTrackerStore({
  storage,
  series,
  getToday,
  random = Math.random,
}: Options) {
  /** 最後に読み書きできた内容 */
  let base = createInitialState(series);
  /** まだ書き込めていない変更 */
  let pending: Change[] = [];
  let started = false;
  /** 起動したときから読めず、まだ書き直せていない文字列 */
  let unreadAtLoad: string | null = null;
  const listeners = new Set<() => void>();

  const read = (): { raw: string | null } | null => {
    if (!storage) return null;
    try {
      return { raw: storage.getItem(STORAGE_KEY) };
    } catch {
      return null;
    }
  };

  const view = () => seedState(pending.reduce((state, change) => change(state), base), series);

  const first = read();
  if (first && first.raw !== null) {
    const parsed = parseSavedState(first.raw);
    if (parsed.ok) base = seedState(parsed.state, series);
  }
  let snapshot: Snapshot = { state: view(), problem: null, recovery: null, generation: 0 };

  const publish = (next: Partial<Snapshot> = {}) => {
    snapshot = { ...snapshot, ...next, state: view() };
    listeners.forEach((listener) => listener());
  };

  /** 保存先を読み直し、たまっている変更をのせて書き込む */
  function commit() {
    const current = read();
    if (!storage || !current) return publish({ problem: 'unavailable' });

    const { raw } = current;
    let recovery = snapshot.recovery;
    let stored: SavedState | null = null;
    if (raw !== null) {
      const parsed = parseSavedState(raw);
      if (parsed.ok) {
        stored = parsed.state;
        unreadAtLoad = null;
        base = seedState(stored, series);
      } else {
        if (!started) unreadAtLoad = raw;
        const fromLoad = raw === unreadAtLoad;
        // 開いたあとで新しい形式になったのは、新しい版の別のタブ。上書きしない
        if (!fromLoad && parsed.reason === 'unknown-version') {
          return publish({ problem: 'newer-version' });
        }
        const backupKey = backUp(storage, raw);
        if (backupKey === null) return publish({ problem: 'backup-failed' });
        recovery = { backupKey, reason: parsed.reason, when: fromLoad ? 'load' : 'running' };
      }
    }

    const next = view();
    // 変更も初期値の追加もなければ書かない
    const unchanged = stored !== null && pending.length === 0 && next.seeded === stored.seeded;
    if (!unchanged) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        return publish({ problem: 'write-failed', recovery });
      }
    }
    base = next;
    pending = [];
    unreadAtLoad = null;
    publish({ problem: null, recovery });
  }

  const apply = (change: Change) => {
    pending.push(change);
    commit();
  };

  /** 保存できなければ取りやめる。残すと、あとで別のタブの記録を丸ごと消してしまう */
  const replace = (next: SavedState): ReplaceResult => {
    const unsaved = pending;
    pending = [...unsaved, () => next];
    commit();
    const { problem } = snapshot;
    if (problem === 'unavailable') {
      // 読み書きできない環境では画面だけ変える。あとで書き戻さないように、変更は残さない
      base = view();
      pending = [];
    } else if (problem !== null) {
      pending = unsaved;
      publish();
      return 'failed';
    }
    publish({ generation: snapshot.generation + 1 });
    return problem === null ? 'saved' : 'memory';
  };

  return {
    getSnapshot: () => snapshot,

    /** 退避したデータ。呼ぶたびに読み直す */
    backups: () => listBackups(storage),

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** 画面を出したあとに1回呼ぶ。2回呼んでも余計な書き込みはしない */
    start() {
      commit();
      started = true;
    },

    /** 別のタブが保存したときに呼ぶ。読むだけで、書き込まない */
    refresh() {
      const current = read();
      if (!current || current.raw === null) return;
      const parsed = parseSavedState(current.raw);
      if (parsed.ok) {
        unreadAtLoad = null;
        base = seedState(parsed.state, series);
        publish(pending.length === 0 ? { problem: null } : {});
      } else if (parsed.reason === 'unknown-version' && current.raw !== unreadAtLoad) {
        publish({ problem: 'newer-version' });
      }
    },

    /** @returns このチェックで書いた記録。外したときと、別のタブの記録を残したときは null */
    toggle(seriesId: string, workId: string): WatchedEntry | null {
      const marking = entryOf(snapshot.state, seriesId, workId) === null;
      const entry = marking ? { at: getToday() } : null;
      let written: WatchedEntry | null = null;
      apply((state) => {
        // 別のタブで先にチェックしていたら、その日付を残す
        const kept = marking && entryOf(state, seriesId, workId) !== null;
        written = kept ? null : entry;
        return kept ? state : setWatched(state, seriesId, workId, entry);
      });
      return written;
    },

    /** 取り消し。チェックで書いた記録がそのまま残っているときだけ、未視聴に戻す */
    undoCheck(seriesId: string, workId: string, written: WatchedEntry) {
      apply((state) =>
        sameEntry(entryOf(state, seriesId, workId), written)
          ? setWatched(state, seriesId, workId, null)
          : state,
      );
    },

    setHideSpoilers(hideSpoilers: boolean) {
      apply((state) => ({ ...state, settings: { ...state.settings, hideSpoilers } }));
    },

    // ここからルートの編集。どれも操作として適用するので、別のタブの編集は消えない

    /** @returns 作ったルートの id。名前が空なら作らず null */
    createRoute(seriesId: string, name: string): string | null {
      if (name.trim() === '') return null;
      const seed = routeIdSeed(random);
      let id = seed;
      apply((state) => {
        id = uniqueRouteId(
          seed,
          routesOf(state, seriesId).map((r) => r.id),
        );
        return createRoute(state, seriesId, id, name);
      });
      return id;
    },

    renameRoute(seriesId: string, routeId: string, name: string) {
      apply((state) => renameRoute(state, seriesId, routeId, name));
    },

    deleteRoute(seriesId: string, routeId: string) {
      apply((state) => deleteRoute(state, seriesId, routeId));
    },

    addRouteItem(seriesId: string, routeId: string, workId: string) {
      apply((state) => addRouteItem(state, seriesId, routeId, workId));
    },

    removeRouteItem(seriesId: string, routeId: string, workId: string) {
      apply((state) => removeRouteItem(state, seriesId, routeId, workId));
    },

    moveRouteItem(seriesId: string, routeId: string, workId: string, direction: Direction) {
      const works = series.find((s) => s.id === seriesId)?.works ?? [];
      apply((state) => moveRouteItem(state, seriesId, routeId, workId, direction, works));
    },

    setRouteItemOptional(seriesId: string, routeId: string, workId: string, optional: boolean) {
      apply((state) => setItemOptional(state, seriesId, routeId, workId, optional));
    },

    setRouteItemNote(seriesId: string, routeId: string, workId: string, note: string) {
      apply((state) => setItemNote(state, seriesId, routeId, workId, note));
    },

    replace,

    reset() {
      return replace(createInitialState(series));
    },

    dismissRecovery() {
      publish({ recovery: null });
    },
  };
}

export type TrackerStore = ReturnType<typeof createTrackerStore>;
