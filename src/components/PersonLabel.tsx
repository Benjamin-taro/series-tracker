import type { PersonInfo } from '../lib/characters';

const KIND_LABEL = { real: '本名', other: '別名', host: '宿主' } as const;

/** 人物の英語名と、本名や別名。どちらもなければ何も出さない */
export function PersonLabel({ info }: { info: PersonInfo }) {
  if (!info.en && info.aka.length === 0) return null;
  return (
    <span className="block text-xs font-normal text-muted [overflow-wrap:anywhere]">
      {info.en && (
        <span lang="en" className="mr-3 inline-block">
          {info.en}
        </span>
      )}{' '}
      {info.aka.map(({ kind, ja, en }) => (
        <span key={`${kind}:${ja}`} className="mr-3 inline-block">
          {KIND_LABEL[kind]} {ja}
          {en !== ja && (
            <>
              （<span lang="en">{en}</span>）
            </>
          )}
        </span>
      ))}
    </span>
  );
}
