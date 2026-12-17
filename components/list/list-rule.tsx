import Link from "next/link";
import type { SortDir } from "@/lib/list-sort";

/**
 * Shared pieces of the list rule (Joseph, December 16, 2026): column titles
 * that sort both ways, a phone "Sort by" choice, and a column chooser. Each
 * is a plain link or GET form, so they work without JavaScript.
 */

export type ListColumn<K extends string> = {
  key: K;
  label: string;
  /** Words for each direction on phones, e.g. ["A to Z", "Z to A"]. */
  words?: [string, string];
};

function Hidden({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
    </>
  );
}

/** A column title that sorts its column; clicking again flips the order. */
export function SortTh({
  label,
  on,
  dir,
  href,
}: {
  label: string;
  on: boolean;
  dir: SortDir;
  href: string;
}) {
  return (
    <th
      scope="col"
      aria-sort={on ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className="whitespace-nowrap px-3 py-2 font-semibold"
    >
      <Link
        href={href}
        className={`inline-flex items-center gap-1 ${on ? "text-ink" : "text-ink-soft hover:text-ink"}`}
      >
        {label}
        <span aria-hidden className="text-xs">
          {on ? (dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </Link>
    </th>
  );
}

/** Where a list switches from stacked rows to a table. */
export type TableFrom = "md" | "lg";
export const STACKED: Record<TableFrom, string> = {
  md: "md:hidden",
  lg: "lg:hidden",
};
export const TABLE: Record<TableFrom, string> = {
  md: "hidden md:block",
  lg: "hidden lg:block",
};

/** Phones have no column titles to click, so they get a Sort by choice. */
export function PhoneSort<K extends string>({
  columns,
  value,
  hidden,
  tableFrom = "md",
}: {
  columns: readonly ListColumn<K>[];
  value: string;
  hidden: Record<string, string>;
  tableFrom?: TableFrom;
}) {
  return (
    <form
      className={`flex flex-wrap items-center gap-2 text-sm ${STACKED[tableFrom]}`}
    >
      <Hidden values={hidden} />
      <label className="flex items-center gap-2 font-semibold text-ink-soft">
        Sort by
        <select
          name="sortpick"
          defaultValue={value}
          className="h-tap rounded-control border border-border bg-surface px-2 text-base text-ink"
        >
          {columns.flatMap((c) => {
            const [up, down] = c.words ?? ["A to Z", "Z to A"];
            return [
              <option key={`${c.key}.asc`} value={`${c.key}.asc`}>
                {c.label}, {up}
              </option>,
              <option key={`${c.key}.desc`} value={`${c.key}.desc`}>
                {c.label}, {down}
              </option>,
            ];
          })}
        </select>
      </label>
      <button className="h-tap rounded-control border border-border-strong bg-surface px-3 font-semibold text-ink-soft hover:bg-surface-muted">
        Sort
      </button>
    </form>
  );
}

/**
 * Show or hide columns. Sends col=... per ticked box plus cols=<required>,
 * which `readChosenColumns` turns back into the list of shown columns.
 */
export function ColumnChooser<K extends string>({
  optional,
  shown,
  required,
  hidden,
}: {
  optional: readonly ListColumn<K>[];
  shown: readonly K[];
  required: K;
  hidden: Record<string, string>;
}) {
  return (
    <details className="relative">
      <summary className="inline-flex min-h-tap cursor-pointer list-none items-center rounded-control border border-border-strong bg-surface px-3 text-sm font-semibold text-ink-soft hover:bg-surface-muted">
        Columns
      </summary>
      <form className="absolute right-0 z-20 mt-1 flex w-56 flex-col gap-1 rounded-card border border-border bg-surface p-3 shadow-lg">
        <Hidden values={hidden} />
        <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
          Show these columns
        </p>
        {optional.map((c) => (
          <label key={c.key} className="flex min-h-tap items-center gap-2">
            <input
              type="checkbox"
              name="col"
              value={c.key}
              defaultChecked={shown.includes(c.key)}
              className="h-5 w-5"
            />
            {c.label}
          </label>
        ))}
        <input type="hidden" name="cols" value={required} />
        <button className="mt-1 h-tap rounded-control bg-primary text-sm font-semibold text-primary-ink hover:bg-primary-hover">
          Apply
        </button>
      </form>
    </details>
  );
}
