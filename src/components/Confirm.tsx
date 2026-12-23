import { useEffect, useRef, type ReactNode } from 'react';

/** 画面の中の確認の枠。開いたら、その見出しを読めるようにする */
export function Confirm({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="mt-3 rounded-xl border-2 border-control p-3">
      <h4
        ref={ref}
        tabIndex={-1}
        className="scroll-mb-28 font-bold outline-none [overflow-wrap:anywhere]"
      >
        {title}
      </h4>
      {children}
    </div>
  );
}
