import type { SupabaseClient } from "@supabase/supabase-js";
import { dueShifts, type DealDates, type OpenTask } from "@/lib/due-shift";

/** Deal columns an anchor can point at (see ANCHOR_COLUMNS). */
export const DATE_COLUMNS =
  "custom, under_contract_date, signed_date, forecast_close_date, closed_date, live_date, appointment_date";

export function dealDates(row: Record<string, unknown>): DealDates {
  return { row, custom: (row.custom ?? {}) as Record<string, unknown> };
}

/**
 * T3: after a deal's dates change, move its open template tasks to match.
 * Runs as the signed-in person, so RLS limits it to deals they may edit.
 */
export async function followDealDates(
  supabase: SupabaseClient,
  dealId: string,
  before: DealDates,
  after: DealDates,
): Promise<number> {
  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, due_on, task_template_id")
    .eq("transaction_id", dealId)
    .in("status", ["to_do", "waiting"])
    .not("task_template_id", "is", null)
    .returns<OpenTask[]>();
  if (!tasks?.length) return 0;
  const ids = [...new Set(tasks.map((t) => t.task_template_id!))];
  const { data: tpls } = await supabase
    .from("task_templates")
    .select("id, due_anchor, due_offset_days")
    .in("id", ids)
    .returns<
      {
        id: string;
        due_anchor: string | null;
        due_offset_days: number | null;
      }[]
    >();
  const shifts = dueShifts(
    tasks,
    new Map((tpls ?? []).map((t) => [t.id, t])),
    before,
    after,
  );
  for (const s of shifts) {
    const { error } = await supabase
      .from("tasks")
      .update({ due_on: s.due_on })
      .eq("id", s.id);
    if (error) throw new Error(error.message);
  }
  return shifts.length;
}
