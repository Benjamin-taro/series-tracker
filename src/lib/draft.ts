// 入力欄の書きかけを持つ。React には依存しない（画面からは components/useDraft で使う）。

type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

type Options = {
  save: (text: string) => void;
  /** 書きかけが変わった。null は、書きかけなし */
  show: (draft: string | null) => void;
};

export function createDraft({ save, show }: Options) {
  let draft: string | null = null;

  /** 打っていなければ何もしない。先に空にするので、二重には保存しない */
  const flush = () => {
    if (draft === null) return;
    const text = draft;
    draft = null;
    show(null);
    save(text);
  };

  return {
    change(text: string) {
      draft = text;
      show(text);
    },
    flush,
    /**
     * ページを離れるときに保存するようにする。
     * @returns やめる関数。部品が消えるときに呼び、書きかけを保存する。そのあと connect し直せる
     */
    connect(window: Events, document: Events & { readonly visibilityState: string }) {
      const onHidden = () => {
        if (document.visibilityState === 'hidden') flush();
      };
      window.addEventListener('pagehide', flush);
      document.addEventListener('visibilitychange', onHidden);
      return () => {
        window.removeEventListener('pagehide', flush);
        document.removeEventListener('visibilitychange', onHidden);
        flush();
      };
    },
  };
}
