import type { WorkType } from '../schema';
import { TYPE_COLOR, TYPE_LABEL } from './labels';

/** 種別は色と文字の両方で見分ける */
export function TypeTag({ type }: { type: WorkType }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold ${TYPE_COLOR[type]}`}>
      <span aria-hidden="true" className="h-3 w-1 rounded-full bg-current" />
      {TYPE_LABEL[type]}
    </span>
  );
}
