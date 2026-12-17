import Link from "next/link";
import { saveContactFields } from "@/lib/services/pulse-actions";
import { FieldControl, type FieldDef } from "@/components/apps/field-control";

/** Shows a stored value the way people read it. */
function shown(type: string, raw: string): string {
  if (type === "yes_no") return /^(true|yes)$/i.test(raw) ? "Yes" : "No";
  if (type === "date" && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const d = new Date(`${raw.slice(0, 10)}T12:00:00Z`);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  if (type === "currency" && raw && !Number.isNaN(Number(raw)))
    return Number(raw).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
  return raw;
}

/** P11: the account's own fields on a person, with an edit mode. */
export function PersonFields({
  contactId,
  fields,
  custom,
  editing,
}: {
  contactId: string;
  fields: FieldDef[];
  custom: Record<string, string>;
  editing: boolean;
}) {
  return (
    <section
      id="fields"
      className="scroll-mt-20 rounded-card border border-border bg-surface p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">More details</h2>
        {fields.length && !editing ? (
          <Link
            href={`/pulse/${contactId}?edit=fields#fields`}
            scroll={false}
            className="text-sm font-medium text-link hover:text-link-hover"
          >
            Edit
          </Link>
        ) : null}
      </div>
      {fields.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No fields set up yet.{" "}
          <Link
            href="/pulse/settings"
            className="font-medium text-link hover:text-link-hover"
          >
            Add your own fields
          </Link>
          .
        </p>
      ) : editing ? (
        <form action={saveContactFields}>
          <input type="hidden" name="contact_id" value={contactId} />
          <input
            type="hidden"
            name="keys"
            value={fields.map((f) => f.field_key).join(",")}
          />
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {fields.map((f) => (
              <label key={f.field_key} className="block text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">
                  {f.label}
                </span>
                <FieldControl field={f} raw={custom[f.field_key] ?? ""} />
                {f.tooltip ? (
                  <span className="mt-1 block text-xs text-ink-soft">
                    {f.tooltip}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-4">
            <button
              type="submit"
              className="h-8 rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
            >
              Save
            </button>
            <Link
              href={`/pulse/${contactId}#fields`}
              scroll={false}
              className="text-sm text-ink-soft hover:text-ink"
            >
              Cancel
            </Link>
          </div>
        </form>
      ) : (
        <dl className="grid gap-x-6 sm:grid-cols-2">
          {fields.map((f) => (
            <div
              key={f.field_key}
              className="border-b border-border/60 py-2 text-sm"
            >
              <dt className="text-xs font-medium text-ink-soft">{f.label}</dt>
              <dd className="mt-0.5 break-words text-ink">
                {custom[f.field_key] ? (
                  shown(f.field_type, custom[f.field_key])
                ) : (
                  <span className="text-ink-soft">-</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
