/**
 * P29: Pulse dashboard numbers. Pure functions, unit tested. Dates are
 * "YYYY-MM-DD" (or longer ISO strings, compared by their date part).
 */
import { plusDays } from "@/lib/calendar";

const day = (v: string) => v.slice(0, 10);

/** How many dates fall from start to end inclusive. */
export function countIn(
  dates: readonly (string | null)[],
  start: string,
  end: string,
): number {
  let n = 0;
  for (const d of dates) if (d && day(d) >= start && day(d) <= end) n++;
  return n;
}

/** The last N days ending today, and the N days before that. */
export function periods(today: string, n = 30) {
  const start = plusDays(today, -(n - 1));
  return {
    now: { start, end: today },
    before: { start: plusDays(start, -n), end: plusDays(start, -1) },
  };
}

/** "Up 3 from the 30 days before", "Down 2 ...", "Same as ...". */
export function delta(
  now: number,
  before: number,
): { dir: "up" | "down" | "same"; text: string } {
  const d = now - before;
  if (d === 0) return { dir: "same", text: "Same as the 30 days before" };
  return {
    dir: d > 0 ? "up" : "down",
    text: `${d > 0 ? "Up" : "Down"} ${Math.abs(d)} from the 30 days before`,
  };
}

/**
 * Speed to action: the middle (median) wait, in hours, between a person
 * being added and the first call, text, email or meeting logged for them.
 * People never touched are left out and counted separately.
 */
export function speedToAction(
  people: readonly { id: string; created_at: string }[],
  touches: readonly { contact_id: string; occurred_at: string }[],
): { hours: number | null; untouched: number } {
  const first = new Map<string, number>();
  for (const t of touches) {
    const at = Date.parse(t.occurred_at);
    const had = first.get(t.contact_id);
    if (had === undefined || at < had) first.set(t.contact_id, at);
  }
  const waits: number[] = [];
  let untouched = 0;
  for (const p of people) {
    const at = first.get(p.id);
    const created = Date.parse(p.created_at);
    if (at === undefined || at < created) untouched++;
    else waits.push((at - created) / 3_600_000);
  }
  if (!waits.length) return { hours: null, untouched };
  waits.sort((a, b) => a - b);
  const mid = Math.floor(waits.length / 2);
  const hours =
    waits.length % 2 ? waits[mid] : (waits[mid - 1] + waits[mid]) / 2;
  return { hours: Math.round(hours * 10) / 10, untouched };
}

/** "45 min", "3.5 hours", "2 days". */
export function hoursText(h: number | null): string {
  if (h === null) return "None yet";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h * 10) / 10} hours`;
  return `${Math.round(h / 24)} days`;
}
