import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { Btn, In } from "@/components/apps/ui";
import {
  FIELD_TYPES,
  FIELD_TYPE_LABEL,
  STANDARD_FIELDS,
  STANDARD_LABEL,
} from "@/lib/trakkt-fields";
import {
  addFieldToForm,
  createField,
  moveFormField,
  removeFieldFromForm,
  setFieldRequired,
  setFormArchived,
  updateForm,
} from "@/lib/services/trakkt-settings-actions";

export const metadata = { title: "Edit form" };

const input =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm outline-none focus:border-link";

type Placed = {
  id: string;
  sort_order: number;
  required: boolean;
  standard_field: string | null;
  custom_field: { id: string; label: string; field_type: string } | null;
};

export default async function EditForm({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);

  const { data: form } = await supabase
    .from("forms")
    .select(
      "id, name, description, archived, form_fields(id, sort_order, required, standard_field, custom_field:custom_fields(id, label, field_type))",
    )
    .eq("id", id)
    .maybeSingle<{
      id: string;
      name: string;
      description: string | null;
      archived: boolean;
      form_fields: Placed[];
    }>();
  if (!form) notFound();

  const { data: fields } = await supabase
    .from("custom_fields")
    .select("id, label")
    .in("account_id", accountIds)
    .eq("applies_to", "transaction")
    .order("label");

  const placed = [...form.form_fields].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const usedCustom = new Set(placed.map((p) => p.custom_field?.id));
  const usedStd = new Set(placed.map((p) => p.standard_field));

  return (
    <div className="space-y-5">
      <Link
        href="/trakkt/settings"
        className="text-sm text-ink-muted hover:text-ink"
      >
        ← Deal forms
      </Link>

      <form
        action={updateForm}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end"
      >
        <input type="hidden" name="id" value={form.id} />
        <In label="Form name" name="name" defaultValue={form.name} required />
        <In
          label="Description (optional)"
          name="description"
          defaultValue={form.description}
        />
        <Btn>Save</Btn>
      </form>

      <section className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">
            Fields on this form{" "}
            <span className="font-normal text-ink-faint">
              ({placed.length})
            </span>
          </h2>
        </div>
        {placed.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-ink-muted">
            No fields yet. Add one below.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {placed.map((p, i) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm hover:bg-link-wash"
              >
                <div className="flex gap-1">
                  <Move id={p.id} dir="up" disabled={i === 0} />
                  <Move
                    id={p.id}
                    dir="down"
                    disabled={i === placed.length - 1}
                  />
                </div>
                <div className="min-w-40 flex-1">
                  <span className="font-medium text-ink">
                    {p.custom_field?.label ??
                      STANDARD_LABEL[p.standard_field ?? ""] ??
                      (p.standard_field ?? "")
                        .replace(/^f_/, "")
                        .replace(/_/g, " ")}
                  </span>
                  <span className="ml-2 text-xs text-ink-muted">
                    {p.custom_field
                      ? (FIELD_TYPE_LABEL[p.custom_field.field_type] ??
                        p.custom_field.field_type)
                      : "Built-in"}
                  </span>
                </div>
                <form action={setFieldRequired}>
                  <input type="hidden" name="id" value={p.id} />
                  <input
                    type="hidden"
                    name="required"
                    value={String(!p.required)}
                  />
                  <button
                    className={`rounded-chip px-2 py-0.5 text-xs ${p.required ? "bg-link-wash font-medium text-link" : "text-ink-muted hover:text-ink"}`}
                  >
                    {p.required ? "Required" : "Optional"}
                  </button>
                </form>
                <form action={removeFieldFromForm}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="text-xs text-ink-muted hover:text-danger">
                    Remove from form
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          action={addFieldToForm}
          className="space-y-3 rounded-card border border-border bg-surface p-4"
        >
          <h2 className="text-base font-semibold">Add an existing field</h2>
          <input type="hidden" name="form_id" value={form.id} />
          <select name="field" className={input} required defaultValue="">
            <option value="" disabled>
              Pick a field
            </option>
            <optgroup label="Your custom fields">
              {(fields ?? [])
                .filter((f) => !usedCustom.has(f.id))
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Built-in deal fields">
              {STANDARD_FIELDS.filter((f) => !usedStd.has(f.key)).map((f) => (
                <option key={f.key} value={`std:${f.key}`}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          </select>
          <Btn kind="ghost">Add to form</Btn>
        </form>

        <form
          action={createField}
          className="space-y-3 rounded-card border border-border bg-surface p-4"
        >
          <h2 className="text-base font-semibold">Create a new field</h2>
          <input type="hidden" name="form_id" value={form.id} />
          <In
            label="Field name"
            name="label"
            placeholder="e.g. Lender name"
            required
          />
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-medium text-ink-muted">
              Type
            </span>
            <select name="field_type" className={input} defaultValue="text">
              {FIELD_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <In
            label="Choices (for lists, comma separated)"
            name="options"
            placeholder="e.g. Conventional, FHA, VA, Cash"
          />
          <Btn kind="ghost">Create and add</Btn>
        </form>
      </div>

      <form action={setFormArchived} className="pt-2">
        <input type="hidden" name="id" value={form.id} />
        <input type="hidden" name="archived" value={String(!form.archived)} />
        <button className="text-sm text-ink-muted hover:text-danger">
          {form.archived
            ? "Restore this form"
            : "Archive this form (hides the tab; nothing is deleted)"}
        </button>
      </form>
    </div>
  );
}

function Move({
  id,
  dir,
  disabled,
}: {
  id: string;
  dir: "up" | "down";
  disabled: boolean;
}) {
  return (
    <form action={moveFormField}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <button
        disabled={disabled}
        aria-label={dir === "up" ? "Move up" : "Move down"}
        className="flex h-7 w-7 items-center justify-center rounded-control border border-border text-ink-muted hover:text-ink disabled:opacity-30"
      >
        {dir === "up" ? "↑" : "↓"}
      </button>
    </form>
  );
}
