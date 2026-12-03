export const MAX_FAVORITES = 100;

/** Preserve saved choices first; merge only as many new choices as will fit. */
export function planFavoriteMerge(existing: readonly string[], submitted: readonly string[]) {
  const known = new Set(existing);
  const additions = [...new Set(submitted)].filter(id => !known.has(id));
  const remaining = Math.max(0, MAX_FAVORITES - known.size);
  return { accepted: additions.slice(0, remaining), rejected: additions.slice(remaining) };
}
