/**
 * P7: when a logged call, text, email or meeting happened. The form sends a
 * wall-clock time ("2026-12-17T09:30") in the account's time zone; this turns
 * it into a real moment. Blank, unreadable or future times mean "now".
 */
export function loggedAt(local: string, zone: string, now = new Date()): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!m) return now;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let at = wall;
  // Two passes settle the zone offset, including on daylight saving days.
  for (let i = 0; i < 2; i++) at = wall - offsetMs(new Date(at), zone);
  const result = new Date(at);
  if (Number.isNaN(result.getTime()) || result > now) return now;
  return result;
}

function offsetMs(at: Date, zone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
  return asUtc - Math.floor(at.getTime() / 60000) * 60000;
}

/** The value for a datetime-local input showing `at` in `zone`. */
export function localInputValue(at: Date, zone: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
