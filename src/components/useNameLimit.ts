import { useRef, type ChangeEvent, type CompositionEvent } from 'react';
import { limitName } from '../lib/routeName';

/**
 * 名前の入力欄を上限までにする。input の maxLength は絵文字を2字以上に数え、
 * 変換中の文字も切るので使わない。変換中はそのままにして、確定したときに収める。
 */
export function useNameLimit(value: string, onChange: (text: string) => void) {
  /** 変換を始める前の文字列。変換中でなければ null */
  const composingFrom = useRef<string | null>(null);

  const apply = (input: HTMLInputElement, previous: string) => {
    const { text, caret } = limitName(previous, input.value, {
      cursor: input.selectionEnd ?? undefined,
    });
    if (caret !== null) {
      input.value = text;
      input.setSelectionRange(caret, caret);
    }
    onChange(text);
  };

  return {
    onChange(event: ChangeEvent<HTMLInputElement>) {
      if (composingFrom.current === null) apply(event.currentTarget, value);
      else onChange(event.currentTarget.value);
    },
    onCompositionStart() {
      composingFrom.current = value;
    },
    onCompositionEnd(event: CompositionEvent<HTMLInputElement>) {
      const previous = composingFrom.current ?? value;
      composingFrom.current = null;
      apply(event.currentTarget, previous);
    },
  };
}
