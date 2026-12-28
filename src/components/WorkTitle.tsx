import { titlesOf } from '../lib/lang';
import type { Work } from '../schema';
import { useLang } from './useLang';

/** 選んだ言語の題名 */
export function MainTitle({ work }: { work: Work }) {
  const lang = useLang();
  return <span lang={lang}>{titlesOf(work, lang).main}</span>;
}

/** 大きい題名の下に添える、もう一方の言語の題名 */
export function SubTitle({ work, className = 'mt-0.5 text-xs' }: { work: Work; className?: string }) {
  const lang = useLang();
  return (
    <span
      lang={lang === 'en' ? 'ja' : 'en'}
      className={`block leading-snug font-normal text-muted [overflow-wrap:anywhere] ${className}`}
    >
      {titlesOf(work, lang).sub}
    </span>
  );
}
