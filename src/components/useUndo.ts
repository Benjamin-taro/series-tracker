import { useEffect, useState } from 'react';
import { afterSheet, scheduleExpiry, type Undo } from '../lib/undo';

/**
 * 取り消せる操作と、その期限。ボタンが画面になくても期限は進む。
 * 返す visible は、ボタンを出せる画面かどうか。
 */
export function useUndo(sheetOpen: boolean, settingsOpen: boolean) {
  const [undo, setUndo] = useState<Undo | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const visible = !sheetOpen && !settingsOpen;

  // ボタンが消えたり入れ替わったりすると、離れた知らせが来ないので戻す
  useEffect(() => {
    setHovered(false);
    setFocused(false);
  }, [undo?.workId, visible]);

  useEffect(() => {
    setUndo((current) => afterSheet(current, sheetOpen));
  }, [sheetOpen]);

  const held = visible && (hovered || focused);
  useEffect(() => {
    if (!undo) return;
    return scheduleExpiry(undo, { sheetOpen, held }, window, () => setUndo(null));
  }, [undo, sheetOpen, held]);

  return { undo, setUndo, visible, setHovered, setFocused };
}
