import { describe, expect, it } from 'vitest';
import type { Alias, Person, WatchedMap, Work } from '../schema';
import { seriesSchema } from '../schema';
import { sample } from '../test/sample';
import {
  expandCharacter,
  followCharacter,
  listCharacters,
  openCharacter,
  personInfo,
  visibleCast,
  type CharacterPage,
} from './characters';

const work = (id: string, releaseDate: string, characters: string[]): Work => ({
  ...sample.works[0]!,
  id,
  releaseDate,
  characters,
});

const works = [
  work('w1', '2001-01-01', ['甲', '丙']),
  work('w2', '2003-01-01', ['甲', '乙']),
  work('w3', '2002-01-01', ['乙', '丁']),
  work('w4', '2004-01-01', ['甲', '戊']),
];
const aliases: Alias[] = [{ names: ['甲', '丁'], after: 'w4' }];
const seen = (...ids: string[]): WatchedMap => Object.fromEntries(ids.map((id) => [id, { at: null }]));

const list = (watched: WatchedMap, hideSpoilers = true, using = aliases) =>
  listCharacters({ works, aliases: using, watched, hideSpoilers });
const summary = (people: ReturnType<typeof list>) =>
  people.map((p) => [p.name, p.works.map((w) => w.id).join(' '), p.watchedCount]);

describe('listCharacters', () => {
  it('視聴済みがなければ誰も出さない', () => {
    expect(list({})).toEqual([]);
  });

  it('視聴済みの作品に出た人物だけを、本数は全部の出演作で数える', () => {
    expect(summary(list(seen('w1')))).toEqual([
      ['甲', 'w1 w2 w4', 1],
      ['丙', 'w1', 1],
    ]);
  });

  it('after を観るまでは別の人物で、つながりを返さない', () => {
    const people = list(seen('w3'));
    expect(summary(people)).toEqual([
      ['乙', 'w3 w2', 1],
      ['丁', 'w3', 1],
    ]);
    expect(people.map((p) => p.names)).toEqual([['乙'], ['丁']]);
  });

  it('after を観るとつなぎ、先頭の名前にする', () => {
    const people = list(seen('w3', 'w4'));
    expect(people[0]).toMatchObject({ name: '甲', names: ['甲', '丁'], watchedCount: 2 });
    expect(people[0]?.works.map((w) => w.id)).toEqual(['w1', 'w3', 'w2', 'w4']);
    expect(people.map((p) => p.name)).not.toContain('丁');
  });

  it('after が null ならいつでもつなぐ', () => {
    const people = list(seen('w3'), true, [{ names: ['甲', '丁'], after: null }]);
    expect(people.map((p) => p.name)).toEqual(['甲', '乙']);
  });

  it('設定を切ると全員を出し、すべてつなぐ。並びは本数、最初の公開、データの順', () => {
    expect(summary(list({}, false))).toEqual([
      ['甲', 'w1 w3 w2 w4', 0],
      ['乙', 'w3 w2', 0],
      ['丙', 'w1', 0],
      ['戊', 'w4', 0],
    ]);
    const tied = listCharacters({
      works: [work('b', '2002-01-01', ['後']), work('a', '2001-01-01', ['二', '一'])],
      aliases: [],
      watched: {},
      hideSpoilers: false,
    });
    expect(tied.map((p) => p.name)).toEqual(['二', '一', '後']);
  });

  it('1つの作品に両方の名前があっても1本と数える', () => {
    const both = listCharacters({
      works: [work('a', '2001-01-01', ['甲', '丁', '甲'])],
      aliases: [{ names: ['甲', '丁'], after: null }],
      watched: seen('a'),
      hideSpoilers: true,
    });
    expect(summary(both)).toEqual([['甲', 'a', 1]]);
  });
});

describe('伏せる出演 (D-024)', () => {
  const surprised = works.map((w) => (w.id === 'w4' ? { ...w, surpriseCharacters: ['丙'] } : w));
  const listed = (watched: WatchedMap, hideSpoilers = true) =>
    listCharacters({ works: surprised, aliases: [], watched, hideSpoilers });
  const find = (people: ReturnType<typeof listed>, name: string) =>
    people.find((p) => p.name === name)?.works.map((w) => w.id);

  it('その作品を観るまで本数に入れず、観たら加える', () => {
    expect(find(listed(seen('w1')), '丙')).toEqual(['w1']);
    expect(find(listed(seen('w1', 'w4')), '丙')).toEqual(['w1', 'w4']);
  });

  it('伏せた出演の作品だけを観ても、その人物が並ぶ', () => {
    expect(find(listed(seen('w4')), '丙')).toEqual(['w1', 'w4']);
    expect(find(listed(seen('w2')), '丙')).toBeUndefined();
  });

  it('設定を切ると最初から数える', () => {
    expect(find(listed({}, false), '丙')).toEqual(['w1', 'w4']);
  });

  it('未視聴の出演作を開いた画面にも出さず、観たら行を足す', () => {
    const view = (watched: WatchedMap) => ({ watched, hideSpoilers: true });
    const before = seen('w1');
    const person = listed(before).find((p) => p.name === '丙')!;
    const page = expandCharacter(openCharacter(person, view(before)), view(before));
    expect(page.shownIds).toEqual(['w1']);
    const after = seen('w1', 'w4');
    expect(followCharacter(page, listed(after), surprised, view(after)).shownIds).toEqual(['w1', 'w4']);
  });

  it('詳細に出す名前も、観るまでは伏せる', () => {
    const w4 = surprised[3]!;
    expect(visibleCast(w4, { watched: {}, hideSpoilers: true })).toEqual(['甲', '戊']);
    expect(visibleCast(w4, { watched: seen('w4'), hideSpoilers: true })).toEqual(['甲', '戊', '丙']);
    expect(visibleCast(w4, { watched: {}, hideSpoilers: false })).toEqual(['甲', '戊', '丙']);
  });
});

describe('英語名と本名 (D-025)', () => {
  const people: Record<string, Person> = {
    甲: {
      en: 'Hero',
      aka: [
        { kind: 'real', ja: '甲野', en: 'Kono', after: 'w4' },
        { kind: 'other', ja: '甲の別名', en: 'Other', after: null },
      ],
    },
    'K-2': { en: 'K-2', aka: [{ kind: 'other', ja: 'K-2', en: 'K-2', after: null }] },
  };
  const names = (name: string, watched: WatchedMap, hideSpoilers = true) =>
    personInfo(people, name, { watched, hideSpoilers }).aka.map((a) => a.ja);

  it('after の作品を観るまで、本名を出さない', () => {
    expect(names('甲', seen('w1'))).toEqual(['甲の別名']);
    expect(names('甲', seen('w4'))).toEqual(['甲野', '甲の別名']);
    expect(names('甲', {}, false)).toEqual(['甲野', '甲の別名']);
  });

  it('名前と同じものと、情報のない人物は何も返さない', () => {
    const view = { watched: {}, hideSpoilers: true };
    expect(personInfo(people, 'K-2', view)).toEqual({ en: null, aka: [] });
    for (const name of ['不明', 'constructor']) {
      expect(personInfo(people, name, view)).toEqual({ en: null, aka: [] });
    }
  });
});

describe('人物の画面', () => {
  const view = (watched: WatchedMap) => ({ watched, hideSpoilers: true });
  const open = (name: string, watched: WatchedMap) =>
    openCharacter(list(watched).find((p) => p.name === name)!, view(watched));
  const follow = (page: CharacterPage, watched: WatchedMap) =>
    followCharacter(page, list(watched), works, view(watched));
  const ids = (page: CharacterPage) => page.works.map((w) => w.id);

  it('未視聴の行は畳み、開くと全部を公開順で出す', () => {
    const page = open('甲', seen('w2'));
    expect(page.shownIds).toEqual(['w2']);
    expect(expandCharacter(page, view(seen('w2'))).shownIds).toEqual(['w1', 'w2', 'w4']);
  });

  it('設定を切ると最初から全部出す', () => {
    const person = list({}, false)[0]!;
    expect(openCharacter(person, { watched: {}, hideSpoilers: false }).shownIds).toHaveLength(4);
  });

  it('変わりがなければ同じオブジェクトを返す', () => {
    const page = open('甲', seen('w2'));
    expect(follow(page, seen('w2'))).toBe(page);
  });

  it('チェックを外して一覧から出せなくなっても、人物と行は残る', () => {
    const page = open('甲', seen('w2'));
    const after = follow(page, {});
    expect(after).toMatchObject({ name: '甲', shownIds: ['w2'] });
    expect(ids(after)).toEqual(['w1', 'w2', 'w4']);
  });

  it('つながったら先頭の名前に移り、外して分かれても行は消えない', () => {
    const before = open('丁', seen('w3'));
    const joined = follow(before, seen('w3', 'w4'));
    expect(joined.name).toBe('甲');
    expect(joined.shownIds).toEqual(['w3', 'w4']);
    const split = follow(joined, seen('w3'));
    expect(split.name).toBe('甲');
    expect(split.shownIds).toEqual(['w3', 'w4']);
    expect(ids(split)).toEqual(['w1', 'w3', 'w2', 'w4']);
  });

  it('開いた状態でつながると、出ていた行は残し、増えた未視聴の出演作は畳む', () => {
    const before = expandCharacter(open('丁', seen('w3')), view(seen('w3')));
    const joined = follow(before, seen('w3', 'w4'));
    expect(joined).toMatchObject({ name: '甲', expanded: false });
    expect([...joined.shownIds].sort()).toEqual([...new Set([...before.shownIds, 'w4'])].sort());
    expect(joined.works.length).toBeGreaterThan(joined.shownIds.length);
  });
});

// 名前を書かずに、本番の全部の組を同じ条件で確かめる
describe('src/data の aliases', () => {
  const data = Object.values(
    import.meta.glob('../data/*.json', { eager: true, import: 'default' }),
  ).map((raw) => seriesSchema.parse(raw));

  const castOf = (w: Work) => [...w.characters, ...w.surpriseCharacters];

  it('after を観るまでは分かれたままで、観ると先頭の名前にまとまる', () => {
    for (const series of data) {
      for (const [index, { names, after }] of series.aliases.entries()) {
        if (after === null) continue;
        const others = series.works
          .filter((w) => w.id !== after && castOf(w).some((c) => names.includes(c)))
          .map((w) => w.id);
        const listed = (watchedIds: string[]) =>
          listCharacters({
            works: series.works,
            aliases: series.aliases,
            watched: seen(...watchedIds),
            hideSpoilers: true,
          }).filter((p) => p.names.some((n) => names.includes(n)));
        const label = `${series.id} aliases[${index}]`;

        expect(listed(others).every((p) => p.names.length === 1), label).toBe(true);
        const joined = listed([...others, after]);
        expect(joined.length, label).toBe(1);
        expect(joined[0]?.name === names[0], label).toBe(true);
      }
    }
  });

  it('視聴済みの作品に名前のない人物は出さない', () => {
    for (const series of data) {
      for (const work of series.works) {
        const people = listCharacters({
          works: series.works,
          aliases: series.aliases,
          watched: seen(work.id),
          hideSpoilers: true,
        });
        const allSeen = people.every((p) => p.names.some((n) => castOf(work).includes(n)));
        expect(allSeen, work.id).toBe(true);
      }
    }
  });

  it('src/data の全員に英語名があり、名前のつながりを after より先に明かさない', () => {
    for (const series of data) {
      const cast = new Set(series.works.flatMap((w) => [...w.characters, ...w.surpriseCharacters]));
      expect([...cast].filter((name) => !Object.hasOwn(series.people, name))).toEqual([]);
      for (const { names: joined, after } of series.aliases) {
        if (after === null) continue;
        const [main = '', ...others] = joined;
        for (const name of others) {
          expect(series.people[name]!.aka.map((a) => a.ja), name).toContain(main);
          expect(series.people[name]!.en, name).not.toBe(series.people[main]!.en);
        }
        for (const name of joined) {
          for (const aka of series.people[name]!.aka.filter((a) => joined.includes(a.ja))) {
            expect(aka.after, `${series.id} ${name}`).toBe(after);
          }
        }
      }
    }
  });

  it('未視聴の作品に伏せた出演があっても、人物の出演作に入れない', () => {
    for (const series of data) {
      for (const hidden of series.works.filter((w) => w.surpriseCharacters.length > 0)) {
        const people = listCharacters({
          works: series.works,
          aliases: series.aliases,
          watched: seen(...series.works.filter((w) => w.id !== hidden.id).map((w) => w.id)),
          hideSpoilers: true,
        });
        const leaked = people.filter(
          (p) =>
            p.names.some((n) => hidden.surpriseCharacters.includes(n)) &&
            !p.names.some((n) => hidden.characters.includes(n)) &&
            p.works.some((w) => w.id === hidden.id),
        );
        expect(leaked.length, hidden.id).toBe(0);
      }
    }
  });
});
