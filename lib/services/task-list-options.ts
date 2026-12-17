import type { requireSupabase } from "@/lib/auth/supabase-server";
import { ANCHOR_COLUMNS } from "@/lib/due-shift";
import { STATUS_LABELS } from "@/lib/format";
import { keyLabel } from "@/lib/task-list-settings";

type Supabase = Awaited<ReturnType<typeof requireSupabase>>;
type Opt = { value: string; label: string };

/**
 * The choices for "Starts when" and "Due from", read from the account's own
 * stages and custom fields so nothing is hardcoded per customer.
 */
export async function taskListOptions(
  supabase: Supabase,
  accountIds: string[],
) {
  const [{ data: stages }, { data: fields }, { data: anchors }] =
    await Promise.all([
      supabase
        .from("pipeline_stages")
        .select("name")
        .in("account_id", accountIds)
        .order("sort_order"),
      supabase
        .from("custom_fields")
        .select("field_key, label, field_type")
        .in("account_id", accountIds)
        .order("label"),
      supabase
        .from("task_templates")
        .select("due_anchor")
        .in("account_id", accountIds)
        .not("due_anchor", "is", null)
        .limit(5000),
    ]);
  const labels: Record<string, string> = {};
  for (const f of fields ?? []) labels[f.field_key] = f.label;

  const triggerGroups: { label: string; options: Opt[] }[] = [
    {
      label: "Stage",
      options: (stages ?? []).map((s) => ({
        value: `stage:${s.name}`,
        label: `Stage: ${s.name}`,
      })),
    },
    {
      label: "Status",
      options: Object.entries(STATUS_LABELS).map(([k, v]) => ({
        value: `status:${k}`,
        label: `Status: ${v}`,
      })),
    },
    {
      label: "Field is filled in",
      options: (fields ?? []).map((f) => ({
        value: `field:${f.field_key}`,
        label: `Field: ${f.label}`,
      })),
    },
  ];

  const keys = new Set<string>(Object.keys(ANCHOR_COLUMNS));
  for (const f of fields ?? [])
    if (f.field_type === "date") keys.add(f.field_key);
  for (const a of anchors ?? []) if (a.due_anchor) keys.add(a.due_anchor);
  keys.delete("created");
  const anchorOptions: Opt[] = [
    { value: "created", label: keyLabel("created", labels) },
    ...[...keys]
      .map((k) => ({ value: k, label: keyLabel(k, labels) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];

  return { labels, triggerGroups, anchorOptions };
}
