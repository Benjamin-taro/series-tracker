import { formatHash, type HashRoute } from './hashRoute';

/** ブラウザの history のうち使う部分。テストでは差し替える */
export type HistoryPort = {
  readonly state: unknown;
  pushState(state: unknown, unused: string, url: string): void;
  replaceState(state: unknown, unused: string, url: string): void;
  back(): void;
};

/** 一覧の上にシートを積んだ履歴だという印。再読み込みしても history に残る */
const SHEET_STATE = { sheet: true };

const SETTINGS_STATE = { settings: true };

const hasMark = (state: unknown, mark: string): boolean =>
  typeof state === 'object' &&
  state !== null &&
  (state as Record<string, unknown>)[mark] === true;

/** いまの履歴の段が設定画面か。URL は変えないので、history の state で見分ける */
export const isSettingsEntry = (state: unknown): boolean => hasMark(state, 'settings');

/**
 * 履歴の積み方を決める。積むのは「一覧からシートか設定を開く」ときの1段だけで、
 * シートの中の移動とシリーズの切り替えは置き換える。
 */
export function createNavigator(history: HistoryPort) {
  // back() は非同期なので、連打で2段戻ってサイトの外に出ないようにする
  let closing = false;

  return {
    openWork(current: HashRoute, workId: string): void {
      const url = formatHash({ seriesId: current.seriesId, workId });
      if (current.workId === null) history.pushState(SHEET_STATE, '', url);
      else history.replaceState(history.state, '', url);
    },

    /** @returns back() に任せたら true。このとき画面の更新は popstate で行う */
    closeSheet(current: HashRoute): boolean {
      if (current.workId === null || closing) return closing;
      if (hasMark(history.state, 'sheet')) {
        closing = true;
        history.back();
        return true;
      }
      // 直接リンクで開いたシートは、戻り先がないので置き換える
      history.replaceState(null, '', formatHash({ seriesId: current.seriesId, workId: null }));
      return false;
    },

    /** 設定画面を開く。URL は変えずに1段積み、「戻る」で閉じられるようにする */
    openSettings(current: HashRoute): void {
      if (!isSettingsEntry(history.state)) {
        history.pushState(SETTINGS_STATE, '', formatHash(current));
      }
    },

    /** 画面の更新は popstate で行う */
    closeSettings(): void {
      if (closing || !isSettingsEntry(history.state)) return;
      closing = true;
      history.back();
    },

    replace(route: HashRoute): void {
      history.replaceState(history.state, '', formatHash(route));
    },

    /** 履歴の移動が終わったら呼ぶ */
    settled(): void {
      closing = false;
    },
  };
}
