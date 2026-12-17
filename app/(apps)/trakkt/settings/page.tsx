import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { SubTabs } from "@/components/apps/sub-tabs";
import { Btn, In } from "@/components/apps/ui";
import { FIELD_TYPES, FIELD_TYPE_LABEL } from "@/lib/trakkt-fields";
import {
  createField,
  createForm,
  moveForm,
  setFormArchived,
  updateField,
} from "@/lib/services/trakkt-settings-actions";

export const metadata = { title: "Admin" };

const input =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm outline-none focus:border-link";

export default async function TrakktSettings({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; edit?: string }>;
}) {
  const sp = await searchParams;
  const tab = sp.tab === "fields" ? "fields" : "forms";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);

  const [{ data: forms }, { data: fields }] = await Promise.all([
    supabase
      .from("forms")
      .select("id, name, description, archived, sort_order, form_fields(id)")
      .in("account_id", accountIds)
      .order("sort_order")
      .order("name")
      .returns<
        {
          id: string;
          name: string;
          description: string | null;
          archived: boolean;
          sort_order: number;
          form_fields: { id: string }[];
        }[]
      >(),
    supabase
      .from("custom_fields")
      .select("id, label, field_type, tooltip, options, form_fields(id)")
      .in("account_id", accountIds)
      .eq("applies_to", "transaction")
      .order("label")
      .returns<
        {
          id: string;
          label: string;
          field_type: string;
          tooltip: string | null;
          options: string[];
          form_fields: { id: string }[];
        }[]
      >(),
  ]);
  const active = (forms ?? []).filter((f) => !f.archived);
  const archived = (forms ?? []).filter((f) => f.archived);

  return (
    <div className="space-y-5">
      <SubTabs
        current={
          tab === "fields" ? "/trakkt/settings?tab=fields" : "/trakkt/settings"
        }
        tabs={[
          {
            href: "/trakkt/settings",
            label: "Deal forms",
            count: active.length,
          },
          {
            href: "/trakkt/settings?tab=fields",
            label: "Custom fields",
            count: fields?.length ?? 0,
          },
          { href: "/trakkt/settings/stages", label: "Stages" },
          { href: "/trakkt/settings/tasks", label: "Task lists" },
          { href: "/trakkt/settings/lists", label: "Lists" },
          { href: "/trakkt/settings/documents", label: "Documents" },
          { href: "/trakkt/settings/tags", label: "Tags" },
          { href: "/trakkt/settings/commissions", label: "Commissions" },
          { href: "/trakkt/settings/vendors/offices", label: "Vendor offices" },
          { href: "/trakkt/settings/vendors", label: "Vendor people" },
          { href: "/trakkt/settings/vendors/roles", label: "Vendor roles" },
          { href: "/trakkt/settings/income", label: "Income" },
        ]}
      />

      {tab === "forms" ? (
        <>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Deal forms
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              Each form is a tab on every deal. Build them however your team
              works. The deal ID and property address are the only fixed fields.
            </p>
          </div>

          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-medium uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Form</th>
                  <th className="px-4 py-3">Fields</th>
                  <th className="px-4 py-3 text-right"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {active.map((f, i) => (
                  <tr key={f.id} className="hover:bg-link-wash">
                    <td className="whitespace-nowrap px-4 py-2">
                      <div className="flex gap-1">
                        <MoveBtn id={f.id} dir="up" disabled={i === 0} />
                        <MoveBtn
                          id={f.id}
                          dir="down"
                          disabled={i === active.length - 1}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      <Link
                        href={`/trakkt/settings/forms/${f.id}`}
                        className="font-medium text-ink hover:text-link"
                      >
                        {f.name}
                      </Link>
                      {f.description ? (
                        <div className="text-xs text-ink-muted">
                          {f.description}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-2 text-ink-body">
                      {f.form_fields.length}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Link
                        href={`/trakkt/settings/forms/${f.id}`}
                        className="text-link hover:text-link-hover"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            action={createForm}
            className="flex max-w-xl flex-wrap items-end gap-2 rounded-card border border-border bg-surface p-4"
          >
            <div className="min-w-48 flex-1">
              <In
                label="New form name"
                name="name"
                placeholder="e.g. Buyer Info"
                required
              />
            </div>
            <Btn>Add form</Btn>
          </form>

          {archived.length ? (
            <section className="rounded-card border border-border bg-surface p-4">
              <h2 className="mb-2 text-base font-semibold">Archived forms</h2>
              <ul className="divide-y divide-border text-sm">
                {archived.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="text-ink-muted">{f.name}</span>
                    <form action={setFormArchived}>
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="archived" value="false" />
                      <button className="text-link hover:text-link-hover">
                        Restore
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Custom fields
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">
              Fields your team tracks on a deal. Add one here, then place it on
              any form.
            </p>
          </div>

          <form
            action={createField}
            className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)_auto] sm:items-end"
          >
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
            <Btn>Add field</Btn>
          </form>

          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted text-xs font-medium uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Field</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="hidden px-4 py-3 md:table-cell">On forms</th>
                  <th className="px-4 py-3 text-right"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(fields ?? []).map((f) =>
                  sp.edit === f.id ? (
                    <tr key={f.id} className="bg-link-wash">
                      <td colSpan={4} className="px-4 py-3">
                        <form
                          action={updateField}
                          className="grid gap-3 sm:grid-cols-3 sm:items-end"
                        >
                          <input type="hidden" name="id" value={f.id} />
                          <In
                            label="Field name"
                            name="label"
                            defaultValue={f.label}
                            required
                          />
                          <In
                            label="Help text"
                            name="tooltip"
                            defaultValue={f.tooltip}
                          />
                          {f.field_type === "select" ||
                          f.field_type === "multi_select" ? (
                            <In
                              label="Choices (comma separated)"
                              name="options"
                              defaultValue={(f.options ?? []).join(", ")}
                            />
                          ) : (
                            <input type="hidden" name="options" value="" />
                          )}
                          <div className="flex gap-3 sm:col-span-3">
                            <Btn>Save</Btn>
                            <Link
                              href="/trakkt/settings?tab=fields"
                              className="self-center text-sm text-ink-muted hover:text-ink"
                            >
                              Cancel
                            </Link>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={f.id} className="hover:bg-link-wash">
                      <td className="px-4 py-2 font-medium text-ink">
                        {f.label}
                        {f.tooltip ? (
                          <div className="text-xs font-normal text-ink-muted">
                            {f.tooltip}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-ink-body">
                        {FIELD_TYPE_LABEL[f.field_type] ?? f.field_type}
                      </td>
                      <td className="hidden px-4 py-2 text-ink-body md:table-cell">
                        {f.form_fields.length || (
                          <span className="text-ink-faint">Not on a form</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <Link
                          href={`/trakkt/settings?tab=fields&edit=${f.id}`}
                          className="text-link hover:text-link-hover"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function MoveBtn({
  id,
  dir,
  disabled,
}: {
  id: string;
  dir: "up" | "down";
  disabled: boolean;
}) {
  return (
    <form action={moveForm}>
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
