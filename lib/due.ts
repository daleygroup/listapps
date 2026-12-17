/**
 * Due-date state (D-UX-21). Computed, never stored. Dates are calendar days
 * ("2026-12-19"); "today" is the day in the account's time zone, so an
 * evening in Birmingham is not already tomorrow.
 */

export type DueState = "late" | "today" | "tomorrow" | "week" | "later";

export function todayIn(
  zone: string | null | undefined,
  now: Date = new Date(),
): string {
  try {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: zone || "America/Chicago",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Chicago",
    }).format(now);
  }
}

const dayNumber = (iso: string) =>
  Math.round(
    Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) /
      86_400_000,
  );

export function dueState(
  date: string,
  zone: string | null | undefined,
  now: Date = new Date(),
): DueState {
  const diff = dayNumber(date.slice(0, 10)) - dayNumber(todayIn(zone, now));
  if (diff < 0) return "late";
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff <= 7) return "week";
  return "later";
}
