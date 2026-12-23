import { useLayoutEffect, useRef } from 'react';

type Pending = { workId: string | null; fromKeyboard: boolean };

/**
 * 絞り込みで行が消えるときに、隣の行のチェックボタン（なければ0件表示のボタン）へ移す。
 * 戻り値を、行が消える操作の直前に呼ぶ。
 */
export function useFocusAfterRemoval() {
  const pending = useRef<Pending | null>(null);

  useLayoutEffect(() => {
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    const target = document.querySelector<HTMLElement>(
      next.workId === null ? '[data-empty-reset]' : `[data-work-check="${next.workId}"]`,
    );
    // マウスやタップでは、画面を動かさず枠も出さない
    const options: FocusOptions & { focusVisible: boolean } = {
      preventScroll: !next.fromKeyboard,
      focusVisible: next.fromKeyboard,
    };
    target?.focus(options);
  });

  return (workId: string | null, fromKeyboard: boolean) => {
    pending.current = { workId, fromKeyboard };
  };
}
