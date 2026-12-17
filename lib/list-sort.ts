/**
 * The list rule (Joseph, December 16, 2026): every list has column titles,
 * sorts by any column both ways, has filters and a column chooser, and
 * alternates row colors. These helpers keep sorting the same everywhere.
 */

export type SortDir = "asc" | "desc";
export type SortValue = string | number | null | undefined;

/** Stable sort; empty values always go last, whichever way it sorts. */
export function sortRows<T>(
  rows: readonly T[],
  value: (row: T) => SortValue,
  dir: SortDir,
): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, v: value(row) }))
    .sort((a, b) => {
      const ae = a.v === null || a.v === undefined || a.v === "";
      const be = b.v === null || b.v === undefined || b.v === "";
      if (ae || be) return ae === be ? a.i - b.i : ae ? 1 : -1;
      const c =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : String(a.v).localeCompare(String(b.v), "en-US", {
              numeric: true,
              sensitivity: "base",
            });
      return c === 0 ? a.i - b.i : c * sign;
    })
    .map((x) => x.row);
}

/** Reads `sort` and `dir` from the URL, falling back to a default. */
export function readSort<K extends string>(
  sort: unknown,
  dir: unknown,
  keys: readonly K[],
  fallback: { key: K; dir: SortDir },
): { key: K; dir: SortDir } {
  const key = keys.find((k) => k === sort);
  if (!key) return fallback;
  return { key, dir: dir === "desc" ? "desc" : "asc" };
}

/** Reads the shown columns (`cols=a,b`) from the URL; unknown names are dropped. */
export function readColumns<K extends string>(
  raw: unknown,
  keys: readonly K[],
): K[] {
  if (typeof raw !== "string" || !raw) return [...keys];
  const picked = raw.split(",").filter((c): c is K => keys.includes(c as K));
  return picked.length ? keys.filter((k) => picked.includes(k)) : [...keys];
}

/**
 * Reads sorting and shown columns from a page's URL the same way on every
 * list: column titles send sort and dir, the phone form sends
 * sortpick=key.dir, and the column chooser sends col (one per ticked box)
 * plus cols=<required column>. Returns null for sort when none was asked for.
 */
export function readListParams<K extends string>(
  sp: Record<string, string | string[] | undefined>,
  keys: readonly K[],
  required: K,
): { sort: { key: K; dir: SortDir } | null; cols: K[]; colsParam: string } {
  const [pickKey, pickDir] =
    typeof sp.sortpick === "string" ? sp.sortpick.split(".") : [];
  const key = keys.find((k) => k === (pickKey ?? sp.sort));
  const dirRaw = pickKey ? pickDir : sp.dir;
  const sort = key
    ? { key, dir: (dirRaw === "desc" ? "desc" : "asc") as SortDir }
    : null;
  const ticked = sp.col === undefined ? [] : [sp.col].flat();
  const cols = readColumns(
    sp.col !== undefined || sp.cols === required
      ? [required, ...ticked].join(",")
      : sp.cols,
    keys,
  );
  if (!cols.includes(required)) cols.unshift(required);
  const ordered = keys.filter((k) => cols.includes(k));
  const colsParam = ordered.length === keys.length ? "" : ordered.join(",");
  return { sort, cols: ordered, colsParam };
}
