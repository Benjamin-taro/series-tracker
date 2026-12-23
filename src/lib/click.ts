/** 修飾キーを押したクリックは、新しいタブで開くなどのブラウザの標準の動きに任せる */
export function opensElsewhere(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey;
}
