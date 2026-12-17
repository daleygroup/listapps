/**
 * Pending income (Trakkt T19, D-022). Pure functions only, unit tested.
 *
 * A deal's GCI is its own typed GCI when there is one. Otherwise it is an
 * estimate:
 *   listing: price x (listing % minus buyer agent %)
 *   buyer:   price x buyer agent %, else the account's default buyer %
 * A listing with no buyer agent % uses the default buyer % (D-022).
 * Price is the sale price, else the list price. Which custom fields hold the
 * percents is the account's own setting, never hardcoded.
 */

export interface IncomeSettings {
  default_buyer_percent: number | null;
  listing_percent_field: string | null;
  buyer_percent_field: string | null;
}

export interface IncomeDeal {
  id: string;
  side: string;
  status: string;
  sale_price: number | string | null;
  list_price: number | string | null;
  gci: number | string | null;
  closed_date: string | null;
  forecast_close_date: string | null;
  custom: Record<string, unknown> | null;
  commission_lines?: { payee_kind: string; amount: number | string | null }[];
  address_line1?: string | null;
  city?: string | null;
}

export interface DealIncome {
  gci: number;
  estimated: boolean;
  /** GCI minus every agent, brokerage, royalty, referral and other line. */
  keeps: number;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[%,$\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** Lines that leave the team: everyone except the team's own line. */
const PAID_OUT = new Set([
  "agent",
  "brokerage",
  "royalty",
  "referral",
  "tc",
  "other",
]);

export function dealIncome(
  d: IncomeDeal,
  s: IncomeSettings | null,
): DealIncome {
  const own = num(d.gci);
  let gci = 0;
  let estimated = false;
  if (own !== null && own > 0) {
    gci = own;
  } else {
    const price = num(d.sale_price) ?? num(d.list_price) ?? 0;
    const pct = (field: string | null | undefined) =>
      field ? num(d.custom?.[field]) : null;
    const buyerPct =
      pct(s?.buyer_percent_field) ?? num(s?.default_buyer_percent) ?? null;
    if (d.side === "seller") {
      const listPct = pct(s?.listing_percent_field);
      if (listPct !== null)
        gci = (price * Math.max(0, listPct - (buyerPct ?? 0))) / 100;
    } else if (buyerPct !== null) {
      gci = (price * buyerPct) / 100;
    }
    estimated = gci > 0;
  }
  const out = (d.commission_lines ?? [])
    .filter((l) => PAID_OUT.has(l.payee_kind))
    .reduce((t, l) => t + (num(l.amount) ?? 0), 0);
  return {
    gci: round2(gci),
    estimated,
    keeps: round2(gci - out),
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface MonthRow {
  key: string; // "2026-12"
  label: string; // "Dec 2026"
  deals: (IncomeDeal & DealIncome & { when: string })[];
  closings: number;
  volume: number;
  gci: number;
  keeps: number;
  estimated: number; // how many deals use an estimate
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Groups deals by the month they close: closed deals by closed date, open
 * deals by expected close date. Deals with no date are returned separately.
 */
export function byMonth(
  deals: IncomeDeal[],
  s: IncomeSettings | null,
): { months: MonthRow[]; undated: (IncomeDeal & DealIncome)[] } {
  const map = new Map<string, MonthRow>();
  const undated: (IncomeDeal & DealIncome)[] = [];
  for (const d of deals) {
    const inc = dealIncome(d, s);
    const when = d.status === "closed" ? d.closed_date : d.forecast_close_date;
    if (!when || !/^\d{4}-\d{2}/.test(when)) {
      undated.push({ ...d, ...inc });
      continue;
    }
    const key = when.slice(0, 7);
    const row =
      map.get(key) ??
      ({
        key,
        label: `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`,
        deals: [],
        closings: 0,
        volume: 0,
        gci: 0,
        keeps: 0,
        estimated: 0,
      } satisfies MonthRow);
    row.deals.push({ ...d, ...inc, when });
    row.closings++;
    row.volume += num(d.sale_price) ?? num(d.list_price) ?? 0;
    row.gci = round2(row.gci + inc.gci);
    row.keeps = round2(row.keeps + inc.keeps);
    if (inc.estimated) row.estimated++;
    map.set(key, row);
  }
  return {
    months: [...map.values()].sort((a, b) => a.key.localeCompare(b.key)),
    undated,
  };
}
