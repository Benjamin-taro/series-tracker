import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkSeries } from '../src/lib/integrity';
import { savedStateSchema } from '../src/schema';

// 仕様書の JSON 例と実装のスキーマがずれていないかを確かめる
const doc = readFileSync(new URL('../docs/ARCHITECTURE.md', import.meta.url), 'utf8');
const [seriesExample, workExample, stateExample] = [...doc.matchAll(/```jsonc\n([\s\S]*?)```/g)].map(
  // 例の中の文字列の // は URL の "https://" だけなので、":" の直後でない // をコメントとして落とす
  (match) => JSON.parse(match[1]!.replace(/\s*(?<!:)\/\/.*$/gm, '')),
);

/** 例が参照している作品とグループを、ダミーで補う */
function completed() {
  const stub = (id: string) => ({ ...workExample, id, prerequisites: [] });
  // aliases と people の名前と作品は説明の言葉なので、作品の例にある名前に置き換える
  const names = workExample.characters.slice(0, 2);
  return {
    ...seriesExample,
    aliases: seriesExample.aliases.map((alias: object) => ({
      ...alias,
      names,
      after: workExample.id,
    })),
    people: Object.fromEntries(
      Object.values(seriesExample.people as Record<string, { aka: object[] }>).map((person) => [
        names[0],
        { ...person, aka: person.aka.map((aka) => ({ ...aka, after: workExample.id })) },
      ]),
    ),
    groups: [...seriesExample.groups, { id: workExample.group, label: 'x', parent: 'multiverse' }],
    works: [
      workExample,
      ...[...workExample.prerequisites, ...seriesExample.defaults.watched].map(stub),
    ],
  };
}

describe('ARCHITECTURE §3 の JSON 例', () => {
  it('§3.1 と §3.2 は、参照先を補うと検査を通る', () => {
    const result = checkSeries([{ file: 'mcu.json', data: completed() }]);
    expect(result.issues).toEqual([]);
    expect(result.series).toHaveLength(1);
  });

  it('§3.1 の例そのままでは defaults のリンク切れになる', () => {
    const result = checkSeries([{ file: 'mcu.json', data: seriesExample }]);
    // aliases と people も作品がないので切れる。after は説明の言葉なので、形の検査にもかかる
    expect(result.issues.map((issue) => issue.path)).toEqual([
      'aliases[0].after',
      'people.画面に出す名前.aka[0].after',
      'aliases[0].names[0]',
      'aliases[0].names[1]',
      'aliases[0].after',
      'people["画面に出す名前"]',
      'people["画面に出す名前"].aka[0].after',
      'defaults.watched[0]',
      'defaults.watched[1]',
    ]);
  });

  it('§3.3 の保存状態を通し、内容を変えない', () => {
    expect(savedStateSchema.parse(stateExample)).toEqual(stateExample);
  });
});
