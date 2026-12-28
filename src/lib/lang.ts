// 題名と人物名を、日本語と英語のどちらで大きく出すか（D-027）。
// 視聴記録（STORAGE_KEY）には入れない。前の版を開いたままのタブは、知らない項目がある記録を
// 壊れたものとして扱い、古い内容で上書きしてしまう。
import type { Work } from '../schema';
import type { PersonInfo } from './characters';
import type { StorageLike } from './storage';

export const LANG_KEY = 'series-tracker:lang';

export type Lang = 'ja' | 'en';

/** 大きく出す題名と、添える題名 */
export function titlesOf(work: Pick<Work, 'titleJa' | 'titleOriginal'>, lang: Lang) {
  return lang === 'en'
    ? { main: work.titleOriginal, sub: work.titleJa }
    : { main: work.titleJa, sub: work.titleOriginal };
}

/** 大きく出す名前と、添える名前。英語名がないか同じなら、添える名前は null */
export function namesOf(name: string, info: PersonInfo, lang: Lang) {
  return lang === 'en' && info.en !== null
    ? { main: info.en, sub: name }
    : { main: name, sub: info.en };
}

/** 選んだ言語の置き場。保存できなくても、開いている間は切り替えられる */
export function createLangStore(storage: StorageLike | null) {
  let lang: Lang = 'ja';
  /** 選んだ言語を保存できていない。読み直すと、選ぶ前に戻ってしまう */
  let unsaved = false;
  const listeners = new Set<() => void>();

  /** 読めなければ、いまの値のままにする */
  const load = () => {
    try {
      if (storage && !unsaved) lang = storage.getItem(LANG_KEY) === 'en' ? 'en' : 'ja';
    } catch {
      // 触れない環境
    }
  };
  const publish = () => listeners.forEach((listener) => listener());
  load();

  return {
    getSnapshot: () => lang,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: Lang) {
      lang = next;
      try {
        storage?.setItem(LANG_KEY, next);
        unsaved = false;
      } catch {
        // 保存できなくても、画面は切り替える
        unsaved = true;
      }
      publish();
    },
    /** 別のタブが変えたときに呼ぶ */
    refresh() {
      load();
      publish();
    },
  };
}
