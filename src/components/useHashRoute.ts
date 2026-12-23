import { useEffect, useMemo, useState } from 'react';
import { formatHash, parseHash } from '../lib/hashRoute';
import { createNavigator, isSettingsEntry } from '../lib/navigation';
import type { Series } from '../schema';

/** URL のハッシュと画面をつなぐ。series は描画をまたいで同じ配列を渡す */
export function useHashRoute(series: readonly Series[]) {
  const [hash, setHash] = useState(() => window.location.hash);
  const navigator = useMemo(() => createNavigator(window.history), []);
  const [settingsOpen, setSettingsOpen] = useState(() => isSettingsEntry(window.history.state));
  const route = parseHash(hash, series);

  useEffect(() => {
    const sync = () => {
      navigator.settled();
      setHash(window.location.hash);
      setSettingsOpen(isSettingsEntry(window.history.state));
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, [navigator]);

  // ハッシュなしや知らない id は、表示しているものに合わせて書き直す
  useEffect(() => {
    const shown = parseHash(hash, series);
    if (shown && window.location.hash !== formatHash(shown)) navigator.replace(shown);
  }, [hash, series, navigator]);

  // history を書き換えてもイベントは出ないので、自分で反映する
  const apply = () => {
    setHash(window.location.hash);
    setSettingsOpen(isSettingsEntry(window.history.state));
  };
  const current = () => parseHash(window.location.hash, series);

  return {
    route,
    settingsOpen,
    openSettings() {
      const now = current();
      if (now) navigator.openSettings(now);
      apply();
    },
    closeSettings() {
      navigator.closeSettings();
    },
    openWork(workId: string) {
      const now = current();
      if (now) navigator.openWork(now, workId);
      apply();
    },
    closeSheet() {
      const now = current();
      if (now && !navigator.closeSheet(now)) apply();
    },
    selectSeries(seriesId: string) {
      navigator.replace({ seriesId, workId: null });
      apply();
    },
  };
}
