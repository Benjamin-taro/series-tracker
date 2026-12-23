import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  /** 見出しの id。開いたときと focusKey が変わったときに、ここへフォーカスする */
  titleId: string;
  focusKey?: string;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

/** 下から開くシート。dialog を使うので、開いている間は後ろを操作できない */
export function Sheet({ titleId, focusKey, footer, onClose, children }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const downOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // 後ろの一覧を動かさない。:has() がないブラウザでも効くように、class を付ける
    document.documentElement.classList.add('sheet-open');
    return () => {
      document.documentElement.classList.remove('sheet-open');
      dialog?.close();
    };
  }, []);

  // showModal のあとで見出しに移す。中身が入れ替わったときも先頭から読めるようにする
  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>(`#${titleId}`)?.focus();
  }, [titleId, focusKey]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="sheet mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-line bg-surface p-0 text-ink backdrop:bg-black/60 open:flex"
      onCancel={(event) => {
        // ファイル選択を取りやめたときの cancel は、ここには関係ない
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // ブラウザが cancel を飛ばして閉じた場合も、URL を合わせる
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      // 中身は dialog いっぱいに敷いているので、dialog 自身が押されたら背景のタップ
      onPointerDown={(event) => {
        downOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (downOnBackdrop.current && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex shrink-0 justify-end px-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg px-4 text-sm font-bold"
        >
          <span aria-hidden="true">✕ </span>閉じる
        </button>
      </div>
      <div key={focusKey} className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4">
        {children}
      </div>
      {footer && (
        <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      )}
    </dialog>
  );
}
