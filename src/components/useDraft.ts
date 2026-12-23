import { useEffect, useRef, useState } from 'react';
import { createDraft } from '../lib/draft';

/**
 * 入力中の文字を手元に持つ。別のタブの保存で描き直されても、書きかけは変わらない。
 * 保存するのは、欄を離れたとき、部品が消えるとき、ページを離れるとき。
 * 打っていなければ何も書かないので、別のタブの新しい値を古い値で上書きしない。
 * 判断は lib/draft にある。
 */
export function useDraft(value: string, save: (text: string) => void) {
  const [draft, setDraft] = useState<string | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const [controller] = useState(() =>
    createDraft({ save: (text) => saveRef.current(text), show: setDraft }),
  );

  useEffect(() => controller.connect(window, document), [controller]);

  return { text: draft ?? value, change: controller.change, flush: controller.flush };
}

/** 日本語入力の変換を確定する Enter。Safari は確定のあとに keyCode 229 で届く */
export function isComposingKey(event: {
  nativeEvent: { isComposing: boolean };
  keyCode: number;
}): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}
