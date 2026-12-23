import { useEffect, useState, useSyncExternalStore } from 'react';
import { createTrackerStore } from '../lib/store';
import { STORAGE_KEY, type Series } from '../schema';

/** Cookie を止めた環境などでは、localStorage に触るだけで例外になる */
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * 視聴記録と設定の読み書きはここだけで行う。判断は lib/store にある。
 * series は描画をまたいで同じ配列を渡す。
 */
export function useTrackerState(series: readonly Series[], getToday: () => string) {
  const [store] = useState(() =>
    createTrackerStore({ storage: browserStorage(), series, getToday, random: Math.random }),
  );
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);

  useEffect(() => {
    // 別のタブの保存を映す。戻る・進むで復元されたページは、その間の知らせを受けていない
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY) store.refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', store.refresh);
    store.start();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', store.refresh);
    };
  }, [store]);

  return { ...snapshot, store };
}
