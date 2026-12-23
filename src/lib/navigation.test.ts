import { describe, expect, it } from 'vitest';
import { createNavigator, isSettingsEntry, type HistoryPort } from './navigation';

/** 履歴を配列で持つ偽物。back() はすぐには反映せず、flush() で反映する */
function fakeHistory(url: string) {
  const entries: { state: unknown; url: string }[] = [{ state: null, url }];
  let index = 0;
  let pending = 0;
  const port: HistoryPort = {
    get state() {
      return entries[index]?.state;
    },
    pushState(state, _unused, next) {
      entries.splice(index + 1, entries.length, { state, url: next });
      index += 1;
    },
    replaceState(state, _unused, next) {
      entries[index] = { state, url: next };
    },
    back() {
      pending += 1;
    },
  };
  return {
    port,
    flush() {
      index -= pending;
      pending = 0;
    },
    url: () => entries[index]?.url,
    length: () => entries.length,
    index: () => index,
  };
}

const list = { seriesId: 's', workId: null };
const sheet = (workId: string) => ({ seriesId: 's', workId });

describe('createNavigator', () => {
  it('開いて閉じるのを繰り返しても履歴は増え続けない', () => {
    const history = fakeHistory('#/s');
    const nav = createNavigator(history.port);
    for (const id of ['a', 'b', 'c']) {
      nav.openWork(list, id);
      expect(history.url()).toBe(`#/s/work/${id}`);
      expect(nav.closeSheet(sheet(id))).toBe(true);
      history.flush();
      nav.settled();
    }
    expect(history.index()).toBe(0);
    expect(history.length()).toBe(2);
  });

  it('シートの中の移動は積まず、1回で一覧に戻る', () => {
    const history = fakeHistory('#/s');
    const nav = createNavigator(history.port);
    nav.openWork(list, 'a');
    nav.openWork(sheet('a'), 'b');
    expect(history.url()).toBe('#/s/work/b');
    nav.closeSheet(sheet('b'));
    history.flush();
    expect(history.url()).toBe('#/s');
  });

  it('閉じるを連打しても1段しか戻らない', () => {
    const history = fakeHistory('#/s');
    const nav = createNavigator(history.port);
    nav.openWork(list, 'a');
    nav.closeSheet(sheet('a'));
    nav.closeSheet(sheet('a'));
    history.flush();
    expect(history.index()).toBe(0);
  });

  it('直接リンクで開いたシートは、戻らずに一覧へ置き換える', () => {
    const history = fakeHistory('#/s/work/a');
    const nav = createNavigator(history.port);
    nav.openWork(sheet('a'), 'b');
    expect(nav.closeSheet(sheet('b'))).toBe(false);
    expect(history.url()).toBe('#/s');
    expect(history.length()).toBe(1);
  });

  it('シリーズの切り替えは置き換える', () => {
    const history = fakeHistory('#/s');
    createNavigator(history.port).replace({ seriesId: 't', workId: null });
    expect(history.url()).toBe('#/t');
    expect(history.length()).toBe(1);
  });

  it('設定は URL を変えずに1段積み、閉じる連打でも1段だけ戻る', () => {
    const history = fakeHistory('#/s');
    const nav = createNavigator(history.port);
    nav.openSettings(list);
    nav.openSettings(list);
    expect(history.url()).toBe('#/s');
    expect(history.length()).toBe(2);
    expect(isSettingsEntry(history.port.state)).toBe(true);
    nav.closeSettings();
    nav.closeSettings();
    history.flush();
    expect(history.index()).toBe(0);
    expect(isSettingsEntry(history.port.state)).toBe(false);
  });
});
