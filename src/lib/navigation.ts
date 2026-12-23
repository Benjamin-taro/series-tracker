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

const isSheetEntry = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'sheet' in state && state.sheet === true;

/**
 * 履歴の積み方を決める。積むのは「一覧からシートを開く」ときの1段だけで、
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
      if (isSheetEntry(history.state)) {
        closing = true;
        history.back();
        return true;
      }
      // 直接リンクで開いたシートは、戻り先がないので置き換える
      history.replaceState(null, '', formatHash({ seriesId: current.seriesId, workId: null }));
      return false;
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
