/**
 * P28: calendar ranges. Dates are plain "YYYY-MM-DD" strings in the
 * account's time zone; weeks start on Sunday. Pure functions, unit tested.
 */
export type CalView = "day" | "week" | "month" | "agenda";
export const CAL_VIEWS: CalView[] = ["day", "week", "month", "agenda"];

const toDate = (d: string) => new Date(`${d}T12:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function plusDays(d: string, n: number): string {
  const x = toDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return toIso(x);
}

export function weekStart(d: string): string {
  return plusDays(d, -toDate(d).getUTCDay());
}

const monthStart = (d: string) => `${d.slice(0, 7)}-01`;

function plusMonths(d: string, n: number): string {
  const x = toDate(monthStart(d));
  x.setUTCMonth(x.getUTCMonth() + n);
  return toIso(x);
}

/** First and last day (inclusive) the view shows around the anchor date. */
export function calRange(
  view: CalView,
  anchor: string,
): { start: string; end: string } {
  switch (view) {
    case "day":
      return { start: anchor, end: anchor };
    case "week":
      return { start: weekStart(anchor), end: plusDays(weekStart(anchor), 6) };
    case "agenda":
      return { start: anchor, end: plusDays(anchor, 29) };
    case "month": {
      const first = monthStart(anchor);
      const last = plusDays(plusMonths(first, 1), -1);
      return { start: weekStart(first), end: plusDays(weekStart(last), 6) };
    }
  }
}

/** The anchor for the previous (-1) or next (+1) page of a view. */
export function calShift(view: CalView, anchor: string, dir: -1 | 1): string {
  if (view === "month") return plusMonths(anchor, dir);
  const step = { day: 1, week: 7, agenda: 30 }[view];
  return plusDays(anchor, step * dir);
}

/** Every date from start to end inclusive. */
export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = plusDays(d, 1)) out.push(d);
  return out;
}

/** "December 2026", "Dec 13 to 19, 2026" or "Thursday, Dec 17, 2026". */
export function calTitle(view: CalView, anchor: string): string {
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    toDate(d).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  if (view === "month") return fmt(anchor, { month: "long", year: "numeric" });
  if (view === "day")
    return fmt(anchor, {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const { start, end } = calRange(view, anchor);
  return `${fmt(start, { month: "short", day: "numeric" })} to ${fmt(end, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}
