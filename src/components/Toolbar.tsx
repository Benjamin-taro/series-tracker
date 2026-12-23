import { useId, useState } from 'react';
import { activeFilterCount, NO_FILTERS, type Filters, type TypeCategory } from '../lib/filter';
import type { SortKey } from '../lib/sort';
import { CheckMark } from './CheckMark';
import { CATEGORY_LABEL } from './labels';

type Props = {
  groupingLabel: string;
  sortKey: SortKey;
  onSortChange: (sortKey: SortKey) => void;
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  /** このシリーズで意味のあるフィルタだけを出す */
  categories: readonly TypeCategory[];
  hasExtras: boolean;
  hasRoutes: boolean;
  shownCount: number;
  totalCount: number;
};

function Chip({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-control px-4 text-sm font-bold aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-ink"
    >
      {pressed && <CheckMark className="h-4 w-4" />}
      {label}
    </button>
  );
}

export function Toolbar(props: Props) {
  const { filters, onFiltersChange, sortKey } = props;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const count = activeFilterCount(filters);

  const sorts: { key: SortKey; label: string }[] = [
    { key: 'release', label: '公開順' },
    { key: 'timeline', label: '時系列順' },
    { key: 'group', label: `${props.groupingLabel}別` },
  ];

  const toggleType = (category: TypeCategory) =>
    onFiltersChange({
      ...filters,
      types: filters.types.includes(category)
        ? filters.types.filter((c) => c !== category)
        : [...filters.types, category],
    });

  return (
    <div className="px-4 pt-4 pb-2">
      <fieldset className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1">
        <legend className="sr-only">並び順</legend>
        {sorts.map(({ key, label }) => (
          // :has() は Firefox 120 以前にないので、見た目は input の隣の要素につける
          <label key={key} className="relative flex cursor-pointer">
            <input
              type="radio"
              name="sort"
              className="peer sr-only"
              checked={sortKey === key}
              onChange={() => props.onSortChange(key)}
            />
            <span className="flex min-h-11 w-full items-center justify-center rounded-lg px-1 text-center text-sm font-bold text-muted peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-accent">
              {label}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="mt-2 flex flex-wrap items-center gap-x-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-control bg-surface px-4 text-sm font-bold"
        >
          絞り込み
          {count > 0 && (
            <span className="min-w-6 rounded-full bg-accent px-1.5 text-center text-accent-ink tabular-nums">
              {count}
              <span className="sr-only">件の条件</span>
            </span>
          )}
          <span aria-hidden="true">{open ? '▲' : '▼'}</span>
        </button>
        {count > 0 && (
          <button
            type="button"
            onClick={() => onFiltersChange(NO_FILTERS)}
            className="min-h-11 px-2 text-sm font-bold underline underline-offset-4"
          >
            解除
          </button>
        )}
        <p role="status" className="ml-auto text-sm text-muted tabular-nums">
          {count > 0
            ? `${props.totalCount}件中 ${props.shownCount}件を表示`
            : `全${props.totalCount}件`}
        </p>
      </div>

      <div id={panelId} hidden={!open} className="mt-2 space-y-3 rounded-xl bg-surface p-3">
        <div role="group" aria-label="条件" className="flex flex-wrap gap-2">
          <Chip
            label="未視聴のみ"
            pressed={filters.unwatchedOnly}
            onClick={() =>
              onFiltersChange({ ...filters, unwatchedOnly: !filters.unwatchedOnly })
            }
          />
          {props.hasExtras && (
            <Chip
              label="本編のみ"
              pressed={filters.mainOnly}
              onClick={() => onFiltersChange({ ...filters, mainOnly: !filters.mainOnly })}
            />
          )}
          {props.hasRoutes && (
            <Chip
              label="ルート内のみ"
              pressed={filters.routeOnly}
              onClick={() => onFiltersChange({ ...filters, routeOnly: !filters.routeOnly })}
            />
          )}
        </div>
        {props.categories.length > 1 && (
          <div role="group" aria-label="種別" className="flex flex-wrap gap-2 border-t border-line pt-3">
            {props.categories.map((category) => (
              <Chip
                key={category}
                label={CATEGORY_LABEL[category]}
                pressed={filters.types.includes(category)}
                onClick={() => toggleType(category)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
