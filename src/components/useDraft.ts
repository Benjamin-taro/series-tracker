import { useEffect, useRef, useState } from 'react';

/**
 * 入力中の文字を手元に持つ。別のタブの保存で描き直されても、書きかけは変わらない。
 * 保存するのは、欄を離れたとき、部品が消えるとき、ページを離れるとき。
 * 打っていなければ何も書かないので、別のタブの新しい値を古い値で上書きしない。
 */
export function useDraft(value: string, save: (text: string) => void) {
  const [draft, setDraft] = useState<string | null>(null);
  const dirty = useRef<string | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const [flush] = useState(() => () => {
    const text = dirty.current;
    if (text === null) return;
    dirty.current = null;
    setDraft(null);
    saveRef.current(text);
  });

  useEffect(() => {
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
  }, [flush]);

  return {
    text: draft ?? value,
    change(text: string) {
      dirty.current = text;
      setDraft(text);
    },
    flush,
  };
}

/** 日本語入力の変換を確定する Enter。Safari は確定のあとに keyCode 229 で届く */
export function isComposingKey(event: {
  nativeEvent: { isComposing: boolean };
  keyCode: number;
}): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}
