import type { requireSupabase } from "@/lib/auth/supabase-server";
import { ANCHOR_COLUMNS, addDays } from "@/lib/due-shift";
import { firedLists, type DealState } from "@/lib/task-triggers";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;
type DealRow = Record<string, unknown> & {
  id: string;
  account_id: string;
  side: string;
};

/** Adds a task list's templates to a deal as tasks, with due dates from the deal. */
export async function insertTaskList(
  supabase: Supabase,
  deal: DealRow,
  listId: string,
): Promise<number> {
  const { data: templates, error: tErr } = await supabase
    .from("task_templates")
    .select("id, name, description, due_offset_days, due_anchor, applies_to")
    .eq("task_list_id", listId)
    .eq("archived", false)
    .order("sort_order");
  if (tErr) throw new Error(tErr.message);
  const today = new Date().toISOString().slice(0, 10);
  const custom = (deal.custom ?? {}) as Record<string, unknown>;
  const rows = (templates ?? [])
    .filter(
      (t) =>
        !t.applies_to ||
        t.applies_to === "all" ||
        t.applies_to === deal.side ||
        deal.side === "dual",
    )
    .map((t) => {
      let anchor: string | null = null;
      if (t.due_anchor === "created") anchor = today;
      else if (t.due_anchor) {
        const col = ANCHOR_COLUMNS[t.due_anchor];
        const v = col ? deal[col] : custom[t.due_anchor];
        anchor =
          typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v : null;
      }
      return {
        account_id: deal.account_id,
        account_path: "",
        transaction_id: deal.id,
        task_template_id: t.id,
        name: t.name,
        description: t.description,
        due_on:
          anchor && t.due_offset_days != null
            ? addDays(anchor, t.due_offset_days)
            : null,
      };
    });
  if (rows.length) {
    const { error } = await supabase.from("tasks").insert(rows);
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

async function readDeal(supabase: Supabase, dealId: string) {
  const { data } = await supabase
    .from("transactions")
    .select("*, stage:pipeline_stages(name)")
    .eq("id", dealId)
    .single<DealRow & { stage: { name: string } | null; status: string }>();
  return data;
}

/** The parts of a deal a trigger looks at, read before a save. */
export async function triggerState(
  supabase: Supabase,
  dealId: string,
): Promise<DealState | null> {
  const d = await readDeal(supabase, dealId);
  if (!d) return null;
  return {
    stageName: d.stage?.name ?? null,
    status: d.status,
    custom: (d.custom ?? {}) as Record<string, unknown>,
  };
}

/**
 * After a save: start every task list whose trigger the deal newly reached.
 * A list already on the deal (any of its tasks present) is never added twice.
 */
export async function runTaskTriggers(
  supabase: Supabase,
  dealId: string,
  before: DealState | null,
): Promise<number> {
  if (!before) return 0;
  const d = await readDeal(supabase, dealId);
  if (!d) return 0;
  const after: DealState = {
    stageName: d.stage?.name ?? null,
    status: d.status,
    custom: (d.custom ?? {}) as Record<string, unknown>,
  };
  const { data: lists } = await supabase
    .from("task_lists")
    .select("id, applies_to, trigger_type, trigger_value")
    .eq("account_id", d.account_id)
    .eq("archived", false)
    .in("trigger_type", ["stage", "status", "field"]);
  const fired = firedLists(lists ?? [], d.side, before, after);
  if (!fired.length) return 0;
  const { data: have } = await supabase
    .from("tasks")
    .select("task_template:task_templates(task_list_id)")
    .eq("transaction_id", dealId)
    .not("task_template_id", "is", null)
    .returns<{ task_template: { task_list_id: string } | null }[]>();
  const already = new Set(
    (have ?? []).map((t) => t.task_template?.task_list_id).filter(Boolean),
  );
  let added = 0;
  for (const id of fired)
    if (!already.has(id)) added += await insertTaskList(supabase, d, id);
  return added;
}
