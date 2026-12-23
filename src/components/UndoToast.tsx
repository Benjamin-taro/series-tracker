import { useEffect } from 'react';

type Props = {
  title: string;
  onUndo: (fromKeyboard: boolean) => void;
  onHover: (hovered: boolean) => void;
  onFocusChange: (focused: boolean) => void;
};

/** 数秒で消える「取り消す」。期限は useUndo が持つ */
export function UndoToast({ title, onUndo, onHover, onFocusChange }: Props) {
  // 置き場所が変わって作り直されると、離れた知らせが来ないので戻す
  useEffect(
    () => () => {
      onHover(false);
      onFocusChange(false);
    },
    [onHover, onFocusChange],
  );

  return (
    <div
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
      // 余白は px にして、文字を大きくしても文の幅が削られないようにする
      className="toast flex flex-wrap items-center gap-x-[12px] gap-y-[4px] rounded-xl bg-ink py-[6px] pr-[8px] pl-[12px] text-bg shadow-lg"
    >
      {/* 狭いときは文の下にボタンが回る。長い題名は2行で省略する（全文は読み上げる） */}
      <p className="min-w-0 flex-[1_1_10rem] text-sm leading-snug [overflow-wrap:anywhere]">
        <span className="line-clamp-2">『{title}』</span>
        <span className="block">視聴済みにしました</span>
      </p>
      <button
        type="button"
        onClick={(event) => onUndo(event.detail === 0)}
        className="ml-auto min-h-[44px] shrink-0 rounded-lg border border-bg px-4 py-[6px] text-sm font-bold focus-visible:outline-bg"
      >
        取り消す
      </button>
    </div>
  );
}
