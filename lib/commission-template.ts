/**
 * T13: commission templates. A template is the account's own list of
 * lines (who is paid, and how much). Each line is a flat amount, a percent
 * of GCI, or a percent of what is left after the lines above it (for
 * example a royalty taken after a referral). Pure functions, unit tested.
 */
export const PAYEE_KINDS = [
  "agent",
  "team",
  "brokerage",
  "royalty",
  "referral",
  "tc",
  "other",
] as const;

export type TemplateLine = {
  payee_kind: string;
  payee_name: string | null;
  percent: number | null;
  /** "gci": percent of GCI. "left": percent of what is left so far. */
  basis: "gci" | "left";
  amount: number | null;
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[%,$\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** Reads stored lines, dropping anything malformed. */
export function parseLines(raw: unknown): TemplateLine[] {
  if (!Array.isArray(raw)) return [];
  const out: TemplateLine[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const kind = String(o.payee_kind ?? "");
    if (!(PAYEE_KINDS as readonly string[]).includes(kind)) continue;
    const percent = num(o.percent);
    const amount = num(o.amount);
    if (percent == null && amount == null) continue;
    out.push({
      payee_kind: kind,
      payee_name:
        typeof o.payee_name === "string" && o.payee_name.trim()
          ? o.payee_name.trim()
          : null,
      percent,
      basis: o.basis === "left" ? "left" : "gci",
      amount: percent == null ? amount : null,
    });
  }
  return out;
}

/** The commission lines a template gives on a deal with this GCI. */
export function linesForDeal(
  lines: readonly TemplateLine[],
  gci: number | null,
): {
  payee_kind: string;
  payee_name: string | null;
  percent: number | null;
  amount: number | null;
}[] {
  let left = gci;
  return lines.map((l) => {
    let amount = l.amount;
    if (l.percent != null) {
      const base = l.basis === "left" ? left : gci;
      amount = base == null ? null : Math.round(base * l.percent) / 100;
    }
    if (left != null && amount != null && l.payee_kind !== "team")
      left = Math.round((left - amount) * 100) / 100;
    return {
      payee_kind: l.payee_kind,
      payee_name: l.payee_name,
      percent: l.percent,
      amount,
    };
  });
}

/** Plain words for one line, for the settings page. */
export function describeLine(l: TemplateLine): string {
  if (l.percent != null)
    return `${l.percent}% of ${l.basis === "left" ? "what's left" : "GCI"}`;
  return `$${(l.amount ?? 0).toLocaleString("en-US")}`;
}
