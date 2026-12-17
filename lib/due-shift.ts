/**
 * T3: task due dates follow the deal's dates. A task template says "due N
 * days after <anchor>", where the anchor is a deal date (a built-in column or
 * a custom field from the Sisu import). When that date changes, open tasks
 * built from the template move with it, unless someone changed the task's
 * due date by hand (then it no longer matches the old calculation).
 */

/** Sisu anchor keys that live in built-in deal columns. */
export const ANCHOR_COLUMNS: Record<string, string> = {
  under_contract_date: "under_contract_date",
  finalized_date: "under_contract_date",
  signed_date: "signed_date",
  forecasted_closed_date: "forecast_close_date",
  closed_settlement_date: "closed_date",
  mls_live_date: "live_date",
  f_1st_time_appt_met: "appointment_date",
};

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type DealDates = {
  row: Record<string, unknown>;
  custom: Record<string, unknown>;
};

/** The date an anchor points at on a deal, or null. "created" has no date here. */
export function anchorDate(anchor: string, deal: DealDates): string | null {
  const col = ANCHOR_COLUMNS[anchor];
  const v = col ? deal.row[col] : deal.custom[anchor];
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)
    ? v.slice(0, 10)
    : null;
}

export type OpenTask = {
  id: string;
  due_on: string | null;
  task_template_id: string | null;
};
export type TemplateTiming = {
  due_anchor: string | null;
  due_offset_days: number | null;
};

/** The tasks whose due date should move, with their new due date. */
export function dueShifts(
  tasks: readonly OpenTask[],
  templates: ReadonlyMap<string, TemplateTiming>,
  before: DealDates,
  after: DealDates,
): { id: string; due_on: string | null }[] {
  const out: { id: string; due_on: string | null }[] = [];
  for (const t of tasks) {
    const tpl = t.task_template_id ? templates.get(t.task_template_id) : null;
    if (!tpl?.due_anchor || tpl.due_anchor === "created") continue;
    if (tpl.due_offset_days == null) continue;
    const was = anchorDate(tpl.due_anchor, before);
    const now = anchorDate(tpl.due_anchor, after);
    if (was === now) continue;
    const oldDue = was ? addDays(was, tpl.due_offset_days) : null;
    // Changed by hand: leave it alone.
    if (t.due_on !== oldDue) continue;
    const newDue = now ? addDays(now, tpl.due_offset_days) : null;
    if (newDue !== t.due_on) out.push({ id: t.id, due_on: newDue });
  }
  return out;
}
