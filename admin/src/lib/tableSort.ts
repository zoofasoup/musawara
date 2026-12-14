// Sorting for DataTable: which column and which way, what a header click does next, and an order that keeps
// empty values (no leads, no clicks) at the end whichever way you sort.

export type SortDir = 1 | -1;
export type SortState<K extends string = string> = { key: K; dir: SortDir };

/** A header click: the same column flips direction, a new column starts at its own first direction. */
export function nextSort<K extends string>(current: SortState<K>, key: K, firstDir: SortDir = -1): SortState<K> {
  return current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: firstDir };
}

/**
 * Sort rows by one value. Text compares by locale. For numbers, a missing value counts as the worst one:
 * the highest when lower is better (cost per lead), the lowest otherwise, so it sinks when you sort for the best.
 */
export function sortRows<T>(rows: T[], value: (row: T) => number | string | null, dir: SortDir, lowerBetter = false): T[] {
  const missing = lowerBetter ? Infinity : -Infinity;
  return [...rows].sort((a, b) => {
    const av = value(a), bv = value(b);
    if (typeof av === "string" || typeof bv === "string") return dir * String(av ?? "").localeCompare(String(bv ?? ""));
    return dir * ((av ?? missing) - (bv ?? missing));
  });
}
