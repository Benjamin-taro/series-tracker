import { useState } from 'react';
import { createInitialState, toggleWatched } from '../lib/state';
import type { Series } from '../schema';

/**
 * 視聴記録と設定の読み書きはここだけで行う。
 * 今はメモリ上に持つだけ。保存は Phase 4 でつなぐ。
 */
export function useTrackerState(series: readonly Series[], getToday: () => string) {
  const [state, setState] = useState(() => createInitialState(series));

  return {
    state,
    toggle(seriesId: string, workId: string) {
      const today = getToday();
      setState((previous) => toggleWatched(previous, seriesId, workId, today));
    },
  };
}
