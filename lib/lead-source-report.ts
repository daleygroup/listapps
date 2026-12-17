/**
 * P30: lead source report. For each of the account's lead sources: people
 * from it, deals from it, deals closed, GCI closed, and the share of its
 * deals that closed. Sources with nothing on them are left out.
 */
export type SourceRow = {
  name: string;
  people: number;
  deals: number;
  closed: number;
  gci: number;
  rate: number | null;
};

export const NO_SOURCE = "No source";

export function leadSourceReport(
  sources: readonly { id: string; name: string }[],
  contacts: readonly { lead_source_id: string | null }[],
  deals: readonly {
    lead_source_id: string | null;
    status: string;
    gci: number | string | null;
  }[],
): SourceRow[] {
  const names = new Map(sources.map((s) => [s.id, s.name]));
  const rows = new Map<string, SourceRow>();
  const row = (id: string | null) => {
    const name = (id && names.get(id)) || NO_SOURCE;
    let r = rows.get(name);
    if (!r) {
      r = { name, people: 0, deals: 0, closed: 0, gci: 0, rate: null };
      rows.set(name, r);
    }
    return r;
  };
  for (const c of contacts) row(c.lead_source_id).people++;
  for (const d of deals) {
    const r = row(d.lead_source_id);
    r.deals++;
    if (d.status === "closed") {
      r.closed++;
      r.gci += Number(d.gci ?? 0) || 0;
    }
  }
  for (const r of rows.values())
    r.rate = r.deals ? Math.round((r.closed / r.deals) * 100) : null;
  return [...rows.values()].sort(
    (a, b) =>
      Number(a.name === NO_SOURCE) - Number(b.name === NO_SOURCE) ||
      b.gci - a.gci ||
      b.deals - a.deals ||
      a.name.localeCompare(b.name),
  );
}
