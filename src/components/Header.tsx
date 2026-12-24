import { useEffect, useRef } from 'react';
import { opensElsewhere } from '../lib/click';
import { formatHash } from '../lib/hashRoute';
import type { Progress } from '../lib/progress';
import type { Series } from '../schema';

type Props = {
  series: readonly Series[];
  current: Series;
  progress: Progress;
  onSelect: (seriesId: string) => void;
  onOpenSettings: () => void;
};

export function Header({ series, current, progress, onSelect, onOpenSettings }: Props) {
  const currentTab = useRef<HTMLAnchorElement>(null);
  // シリーズが増えて欄からはみ出しても、選んでいるタブは見えるようにする
  useEffect(() => {
    const tab = currentTab.current;
    const nav = tab?.parentElement;
    if (!tab || !nav) return;
    const [tabBox, navBox] = [tab.getBoundingClientRect(), nav.getBoundingClientRect()];
    // 欄より広いタブは、名前の先頭を見せる
    if (tabBox.left < navBox.left || tabBox.width > navBox.width) {
      nav.scrollLeft += tabBox.left - navBox.left;
    } else if (tabBox.right > navBox.right) {
      nav.scrollLeft += tabBox.right - navBox.right;
    }
  }, [current.id]);

  const percent = progress.total === 0 ? 0 : (progress.done / progress.total) * 100;

  return (
    <header className="px-4 pt-3">
      <h1 className="sr-only">{current.title} の視聴状況</h1>
      <div className="flex items-center gap-2 border-b border-line">
        <nav aria-label="シリーズ" className="flex min-w-0 flex-1 gap-1 overflow-x-auto max-[359px]:gap-0">
          {series.map((s) => (
            <a
              key={s.id}
              ref={s.id === current.id ? currentTab : undefined}
              href={formatHash({ seriesId: s.id, workId: null })}
              aria-current={s.id === current.id ? 'page' : undefined}
              onClick={(event) => {
                if (opensElsewhere(event)) return;
                event.preventDefault();
                onSelect(s.id);
              }}
              className="flex min-h-12 shrink-0 items-center border-b-4 border-transparent px-4 text-lg max-[359px]:px-2 font-bold text-muted aria-[current=page]:border-accent aria-[current=page]:text-ink"
            >
              {s.title}
            </a>
          ))}
        </nav>
        <button
          type="button"
          data-settings-button
          aria-haspopup="dialog"
          onClick={onOpenSettings}
          className="my-0.5 min-h-11 shrink-0 rounded-lg border border-control bg-surface px-4 text-sm font-bold"
        >
          設定
        </button>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted">本編の視聴済み</p>
        <p className="font-display tabular-nums">
          <span className="text-4xl font-bold">{progress.done}</span>
          <span className="ml-1 text-lg text-muted">/ {progress.total} 件</span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="シリーズ全体の進捗"
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.done}
        aria-valuetext={`${progress.total}件中${progress.done}件`}
        className="mt-1 h-2.5 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-accent motion-safe:transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </header>
  );
}
