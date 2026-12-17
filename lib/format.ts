export const money = (n: number | string | null | undefined) =>
  n == null || n === ""
    ? ""
    : Number(n).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      });

/** The zone accounts get when none is set (matches the accounts.timezone default). */
export const DEFAULT_ZONE = "America/Chicago";

const validZone = (z: string | null | undefined) => {
  try {
    if (z) new Intl.DateTimeFormat("en-US", { timeZone: z });
    return z || DEFAULT_ZONE;
  } catch {
    return DEFAULT_ZONE;
  }
};

/** True for "2026-12-16T03:00:00Z" or "2026-12-16 03:00:00+00", not "2026-12-16". */
const isTimestamp = (d: string) => /^\d{4}-\d{2}-\d{2}[T ]\d/.test(d);

/**
 * "Dec 16, 2026, 8:15 PM" in the account's own time zone. Timestamps are
 * stored in UTC, so an evening call must not show as the next day.
 */
export const dateTime = (
  ts: string | null | undefined,
  zone?: string | null,
) => {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", {
    timeZone: validZone(zone),
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

/**
 * "Dec 16, 2026". A plain date (YYYY-MM-DD) shows as written. A full
 * timestamp is first moved into the account's time zone.
 */
export const shortDate = (
  d: string | null | undefined,
  zone?: string | null,
) => {
  if (!d) return "";
  if (isTimestamp(d)) {
    const t = new Date(d);
    if (!Number.isNaN(t.getTime()))
      return t.toLocaleDateString("en-US", {
        timeZone: validZone(zone),
        month: "short",
        day: "numeric",
        year: "numeric",
      });
  }
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const STATUS_LABELS: Record<string, string> = {
  pipeline: "Pipeline",
  appointment_met: "Appt Met",
  signed: "Signed",
  live_listing: "Live Listing",
  pending: "Pending",
  closed: "Closed",
  expired: "Expired",
  lost: "Lost",
};

export const STATUS_STYLES: Record<string, string> = {
  pipeline: "bg-surface-muted text-ink-muted",
  appointment_met: "bg-surface-muted text-ink",
  signed: "bg-primary/10 text-primary",
  live_listing: "bg-primary/20 text-primary",
  pending: "bg-primary text-primary-ink",
  closed: "bg-success/15 text-success",
  expired: "bg-warning/15 text-warning",
  lost: "bg-danger/10 text-danger",
};

export const fullName = (
  c:
    | { first_name?: string | null; last_name?: string | null }
    | null
    | undefined,
) => (c ? [c.first_name, c.last_name].filter(Boolean).join(" ") : "");

export const address = (t: {
  address_line1?: string | null;
  city?: string | null;
}) => [t.address_line1, t.city].filter(Boolean).join(", ") || "No address yet";

export const phone = (e164: string) => {
  const d = e164.replace(/^\+1/, "");
  return d.length === 10
    ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
    : e164;
};
