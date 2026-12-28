import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createLangStore, LANG_KEY, type Lang } from '../lib/lang';
import { browserStorage } from './browserStorage';

/** 題名と人物名を大きく出す言語 */
export const LangContext = createContext<Lang>('ja');
export const useLang = () => useContext(LangContext);

/** 言語の読み書き。App で1回だけ使い、ほかの部品には LangContext で渡す */
export function useLangSetting() {
  const [store] = useState(() => createLangStore(browserStorage()));
  const lang = useSyncExternalStore(store.subscribe, store.getSnapshot);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === LANG_KEY) store.refresh();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', store.refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', store.refresh);
    };
  }, [store]);

  return { lang, setLang: store.set };
}
