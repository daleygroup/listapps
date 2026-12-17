/**
 * Pure helpers for Home (UX-6). Dates are calendar days ("2026-12-16").
 */

/** Monday to Sunday of the week holding `today`. */
export function weekRange(today: string): { start: string; end: string } {
  const d = new Date(`${today}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7; // days since Monday
  const start = new Date(d.getTime() - back * 86_400_000);
  const end = new Date(start.getTime() + 6 * 86_400_000);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/** "Good morning" before noon, "Good afternoon" before 5 PM, else evening. */
export function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** The hour (0 to 23) right now in a time zone. */
export function hourIn(zone: string | null | undefined, now = new Date()) {
  try {
    return Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h23",
        timeZone: zone || "America/Chicago",
      }).format(now),
    );
  } catch {
    return now.getUTCHours();
  }
}

/** First name for the greeting, from a full name or an email. */
export function firstName(fullName: string | null, email: string | null) {
  const n = (fullName ?? "").trim().split(/\s+/)[0];
  if (n) return n;
  const local = (email ?? "").split("@")[0].split(/[._-]/)[0];
  return local ? local[0].toUpperCase() + local.slice(1) : "";
}
