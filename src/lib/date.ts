/** 端末の現地日付を YYYY-MM-DD にする */
export function toLocalDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function yearOf(date: string): string {
  return date.slice(0, 4);
}

/** YYYY-MM-DD を「2008年5月2日」にする */
export function formatDateJa(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}年${month}月${day}日`;
}

/** document のうち使う部分。テストでは差し替える */
type VisibilitySource = {
  readonly visibilityState: string;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
};

/**
 * 画面に戻ってきたときに今日の日付を取り直す。開いたまま日付をまたいでも古くならないようにする。
 * @returns 監視をやめる関数
 */
export function watchToday(
  source: VisibilitySource,
  getToday: () => string,
  onToday: (today: string) => void,
): () => void {
  const listener = () => {
    if (source.visibilityState === 'visible') onToday(getToday());
  };
  source.addEventListener('visibilitychange', listener);
  return () => source.removeEventListener('visibilitychange', listener);
}
