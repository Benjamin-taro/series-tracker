type Props = {
  title: string;
  onUndo: (fromKeyboard: boolean) => void;
  onHover: (hovered: boolean) => void;
  onFocusChange: (focused: boolean) => void;
};

/** 数秒で消える「取り消す」。期限は useUndo が持つ */
export function UndoToast({ title, onUndo, onHover, onFocusChange }: Props) {
  return (
    <div
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
      className="toast flex items-center gap-3 rounded-xl bg-ink py-1.5 pr-2 pl-4 text-bg shadow-lg"
    >
      <p className="min-w-0 flex-1 text-sm leading-snug [overflow-wrap:anywhere]">
        『{title}』を視聴済みにしました
      </p>
      <button
        type="button"
        onClick={(event) => onUndo(event.detail === 0)}
        className="min-h-11 shrink-0 rounded-lg border border-bg px-4 text-sm font-bold focus-visible:outline-bg"
      >
        取り消す
      </button>
    </div>
  );
}
