import type { PersonInfo } from '../lib/characters';
import { namesOf } from '../lib/lang';
import { useLang } from './useLang';

const KIND_LABEL = { real: '本名', other: '別名', host: '宿主' } as const;

type Props = { name: string; info: PersonInfo };

/** 選んだ言語の人物名 */
export function PersonName({ name, info }: Props) {
  const lang = useLang();
  const { main } = namesOf(name, info, lang);
  return <span lang={main === name ? 'ja' : 'en'}>{main}</span>;
}

/** もう一方の言語の名前と、本名や別名。どちらもなければ何も出さない */
export function PersonLabel({ name, info }: Props) {
  const lang = useLang();
  const { sub } = namesOf(name, info, lang);
  if (!sub && info.aka.length === 0) return null;
  return (
    <span className="block text-xs font-normal text-muted [overflow-wrap:anywhere]">
      {sub && (
        <span lang={sub === name ? 'ja' : 'en'} className="mr-3 inline-block">
          {sub}
        </span>
      )}{' '}
      {info.aka.map(({ kind, ja, en }) => {
        const [first, second] = lang === 'en' ? [en, ja] : [ja, en];
        return (
          <span key={`${kind}:${ja}`} className="mr-3 inline-block">
            {KIND_LABEL[kind]} <span lang={lang}>{first}</span>
            {first !== second && (
              <>
                （<span lang={lang === 'en' ? 'ja' : 'en'}>{second}</span>）
              </>
            )}
          </span>
        );
      })}
    </span>
  );
}
