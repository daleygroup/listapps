export const money = (n: number | string | null | undefined) =>
  n == null || n === ""
    ? ""
    : Number(n).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      });

export const shortDate = (d: string | null | undefined) => {
  if (!d) return "";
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
