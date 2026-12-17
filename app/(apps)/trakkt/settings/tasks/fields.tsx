import { STATUS_LABELS } from "@/lib/format";
import { keyLabel, triggerKey } from "@/lib/task-list-settings";

const field =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-medium text-ink-soft";

export function TriggerSelect({
  groups,
  value,
}: {
  groups: { label: string; options: { value: string; label: string }[] }[];
  value?: string;
}) {
  return (
    <label className="text-sm">
      <span className={labelCls}>Starts when</span>
      <select name="trigger" defaultValue={value ?? "manual"} className={field}>
        <option value="manual">Added by hand</option>
        {groups.map((g) =>
          g.options.length ? (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ) : null,
        )}
      </select>
    </label>
  );
}

export function SideSelect({ value }: { value?: string }) {
  return (
    <label className="text-sm">
      <span className={labelCls}>Used for</span>
      <select name="applies_to" defaultValue={value ?? "all"} className={field}>
        <option value="all">Buyers and sellers</option>
        <option value="buyer">Buyers only</option>
        <option value="seller">Sellers only</option>
      </select>
    </label>
  );
}

export function DueFields({
  anchors,
  offset,
  anchor,
}: {
  anchors: { value: string; label: string }[];
  offset?: number | null;
  anchor?: string | null;
}) {
  const n = offset == null ? "" : String(Math.abs(offset));
  return (
    <div className="grid grid-cols-[5rem_7rem_minmax(0,1fr)] items-end gap-2">
      <label className="text-sm">
        <span className={labelCls}>Due</span>
        <input
          type="number"
          name="due_days"
          min={0}
          defaultValue={n}
          placeholder="0"
          className={field}
        />
      </label>
      <label className="text-sm">
        <span className={labelCls}>Days</span>
        <select
          name="due_when"
          defaultValue={offset != null && offset < 0 ? "before" : "after"}
          className={field}
        >
          <option value="after">after</option>
          <option value="before">before</option>
        </select>
      </label>
      <label className="text-sm">
        <span className={labelCls}>Date</span>
        <select name="due_anchor" defaultValue={anchor ?? ""} className={field}>
          <option value="">No due date</option>
          {anchors.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function startsText(
  l: { trigger_type: string; trigger_value: string | null },
  labels: Record<string, string>,
) {
  if (triggerKey(l.trigger_type, l.trigger_value) === "manual")
    return "Added by hand";
  const v = l.trigger_value!;
  if (l.trigger_type === "stage") return `Starts at stage ${v}`;
  if (l.trigger_type === "status")
    return `Starts at status ${STATUS_LABELS[v] ?? v}`;
  return `Starts when ${keyLabel(v, labels)} is filled in`;
}
