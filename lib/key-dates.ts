/**
 * D-UX-20 / T7: every date on a deal for the Key dates panel. The built-in
 * dates plus the account's own date fields (Sisu import or added in
 * Customize), soonest first. Labels come from the account's fields; nothing
 * about a customer is hardcoded here.
 */
export type KeyDate = { label: string; date: string };

const BUILT_IN: [string, string][] = [
  ["lead_date", "Lead"],
  ["appointment_date", "Appointment"],
  ["signed_date", "Signed"],
  ["live_date", "Live"],
  ["under_contract_date", "Under contract"],
  ["forecast_close_date", "Expected close"],
  ["closed_date", "Closed"],
  ["lost_date", "Lost"],
];

const ISO = /^\d{4}-\d{2}-\d{2}/;

export function keyDates(
  deal: Record<string, unknown>,
  custom: Record<string, unknown>,
  dateFields: readonly { field_key: string; label: string }[],
): KeyDate[] {
  const out: KeyDate[] = [];
  for (const [col, label] of BUILT_IN) {
    const v = deal[col];
    if (typeof v === "string" && ISO.test(v))
      out.push({ label, date: v.slice(0, 10) });
  }
  for (const f of dateFields) {
    const v = custom[f.field_key];
    if (typeof v === "string" && ISO.test(v))
      out.push({ label: f.label, date: v.slice(0, 10) });
  }
  return out.sort(
    (a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label),
  );
}
