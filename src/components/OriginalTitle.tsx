import type { Work } from '../schema';

/** 邦題の下に小さく添える英語の題名 */
export function OriginalTitle({ work }: { work: Work }) {
  return (
    <span
      lang="en"
      className="mt-0.5 block text-xs leading-snug font-normal text-muted [overflow-wrap:anywhere]"
    >
      {work.titleOriginal}
    </span>
  );
}
