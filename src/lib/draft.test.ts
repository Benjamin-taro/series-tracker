import { describe, expect, it, vi } from 'vitest';
import { createDraft } from './draft';

function setup() {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const save = vi.fn();
  const show = vi.fn();
  const draft = createDraft({ save, show });
  return {
    draft,
    save,
    show,
    connect: () => draft.connect(win, doc),
    pagehide: () => win.dispatchEvent(new Event('pagehide')),
    visibility(state: 'hidden' | 'visible') {
      doc.visibilityState = state;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

describe('createDraft', () => {
  it('部品が消えるときに保存する', () => {
    const t = setup();
    const disconnect = t.connect();
    t.draft.change('書きかけ');
    expect(t.save).not.toHaveBeenCalled();
    disconnect();
    expect(t.save.mock.calls).toEqual([['書きかけ']]);
    expect(t.show.mock.calls).toEqual([['書きかけ'], [null]]);
  });

  it('pagehide と hidden で保存し、visible では保存しない', () => {
    const t = setup();
    t.connect();
    t.draft.change('一');
    t.pagehide();
    expect(t.save.mock.calls).toEqual([['一']]);
    t.draft.change('二');
    t.visibility('visible');
    expect(t.save).toHaveBeenCalledTimes(1);
    t.visibility('hidden');
    expect(t.save.mock.calls).toEqual([['一'], ['二']]);
  });

  it('打っていなければ書かない', () => {
    const t = setup();
    const disconnect = t.connect();
    t.draft.flush();
    t.pagehide();
    t.visibility('hidden');
    disconnect();
    expect(t.save).not.toHaveBeenCalled();
  });

  it('二重に保存しない。保存の中からもう一度呼ばれても1回', () => {
    const t = setup();
    const disconnect = t.connect();
    t.save.mockImplementation(() => t.draft.flush());
    t.draft.change('一');
    t.draft.flush();
    t.visibility('hidden');
    t.pagehide();
    disconnect();
    expect(t.save).toHaveBeenCalledTimes(1);
  });

  it('StrictMode のように破棄と再開が続いても動き、やめたあとは反応しない', () => {
    const t = setup();
    t.connect()();
    const disconnect = t.connect();
    expect(t.save).not.toHaveBeenCalled();
    t.draft.change('一');
    t.pagehide();
    t.draft.change('二');
    t.visibility('hidden');
    expect(t.save.mock.calls).toEqual([['一'], ['二']]);
    disconnect();
    t.draft.change('三');
    t.pagehide();
    t.visibility('hidden');
    expect(t.save).toHaveBeenCalledTimes(2);
  });
});
