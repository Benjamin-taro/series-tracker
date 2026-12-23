/** 消える行の代わりにフォーカスする行。次の行、なければ前の行、どちらもなければ null */
export function neighborAfterRemoval(ids: readonly string[], removedId: string): string | null {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}
