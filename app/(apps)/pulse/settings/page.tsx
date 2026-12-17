import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { Btn, In } from "@/components/apps/ui";
import { FIELD_TYPES, FIELD_TYPE_LABEL } from "@/lib/trakkt-fields";
import { fieldInputClass } from "@/components/apps/field-control";
import {
  createField,
  updateField,
} from "@/lib/services/trakkt-settings-actions";

export const metadata = { title: "Customize Pulse" };

/**
 * P11: the account's own fields on people (birthday, kids' names, how they
 * found you...). Nothing here is hardcoded; every field is the customer's.
 */
export default async function PulseSettings({
  searchParams,
}: PageProps<"/pulse/settings">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: fields, error } = await supabase
    .from("custom_fields")
    .select("id, label, field_type, tooltip, options")
    .in("account_id", accountIds)
    .eq("applies_to", "contact")
    .order("label")
    .returns<
      {
        id: string;
        label: string;
        field_type: string;
        tooltip: string | null;
        options: string[];
      }[]
    >();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Fields on people</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Your own fields, shown on every person under &ldquo;More
          details&rdquo;.
        </p>
      </div>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}

      <form
        action={createField}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)_auto] sm:items-end"
      >
        <input type="hidden" name="applies_to" value="contact" />
        <In
          label="Field name"
          name="label"
          placeholder="e.g. Birthday"
          required
        />
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-soft">
            Type
          </span>
          <select
            name="field_type"
            className={fieldInputClass}
            defaultValue="text"
          >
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
          placeholder="e.g. Zillow, Sign call, Referral"
        />
        <Btn>Add field</Btn>
      </form>

      <div className="overflow-hidden rounded-card border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-muted text-xs font-semibold uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-4 py-3">Field</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3 text-right"> </th>
            </tr>
          </thead>
          <tbody>
            {(fields ?? []).length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-4 text-ink-soft">
                  No fields yet. Add your first one above.
                </td>
              </tr>
            ) : null}
            {(fields ?? []).map((f, i) =>
              edit === f.id ? (
                <tr key={f.id}>
                  <td colSpan={3} className="px-4 py-3">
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
                          href="/pulse/settings"
                          className="self-center text-sm text-ink-soft hover:text-ink"
                        >
                          Cancel
                        </Link>
                      </div>
                    </form>
                  </td>
                </tr>
              ) : (
                <tr
                  key={f.id}
                  className={i % 2 ? "bg-surface-muted/60" : undefined}
                >
                  <td className="px-4 py-2 font-medium text-ink">
                    {f.label}
                    {f.tooltip ? (
                      <div className="text-xs font-normal text-ink-soft">
                        {f.tooltip}
                      </div>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-ink-body">
                    {FIELD_TYPE_LABEL[f.field_type] ?? f.field_type}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <Link
                      href={`/pulse/settings?edit=${f.id}`}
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
    </div>
  );
}
