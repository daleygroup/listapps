import Link from "next/link";
import { saveDealForm } from "@/lib/services/trakkt-settings-actions";
import { STANDARD_LABEL } from "@/lib/trakkt-fields";

export type EditableField = {
  required: boolean;
  standard_field: string | null;
  custom_field: {
    field_key: string;
    label: string;
    field_type: string;
    tooltip: string | null;
    options: string[] | null;
  } | null;
};

const input =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm outline-none focus:border-link";

/** Turns a stored value into what an <input> of that type expects. */
function forInput(type: string, raw: string) {
  if (!raw) return "";
  if (type === "date") return raw.slice(0, 10);
  if (type === "datetime") return raw.slice(0, 16).replace(" ", "T");
  if (type === "time") return raw.slice(0, 5);
  if (type === "currency" || type === "number" || type === "percent")
    return raw.replace(/[$,%\s]/g, "");
  return raw;
}

/**
 * Edit mode for one form on a deal. Custom fields are editable here; built-in
 * fields (address, prices, key dates) are the deal's locked core and are
 * edited in the Details panel, so they show read-only.
 */
export function DealFormEditor({
  dealId,
  formId,
  fields,
  custom,
  standardValue,
}: {
  dealId: string;
  formId: string;
  fields: EditableField[];
  custom: Record<string, string>;
  standardValue: (key: string) => string;
}) {
  const keys = fields
    .map((f) => f.custom_field?.field_key)
    .filter(Boolean)
    .join(",");
  return (
    <form action={saveDealForm} className="p-4">
      <input type="hidden" name="deal_id" value={dealId} />
      <input type="hidden" name="form_id" value={formId} />
      <input type="hidden" name="keys" value={keys} />
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {fields.map((f, i) => {
          if (!f.custom_field) {
            const k = f.standard_field ?? "";
            return (
              <div key={i} className="text-sm">
                <div className="mb-1 text-xs font-medium text-ink-muted">
                  {STANDARD_LABEL[k] ?? k.replace(/^f_/, "").replace(/_/g, " ")}
                </div>
                <div className="min-h-8 py-1.5 text-ink-body">
                  {standardValue(k) || (
                    <span className="text-ink-faint">-</span>
                  )}
                  <span className="ml-2 text-xs text-ink-faint">
                    (edit in Details)
                  </span>
                </div>
              </div>
            );
          }
          const c = f.custom_field;
          const name = `cf:${c.field_key}`;
          const raw = custom[c.field_key] ?? "";
          const value = forInput(c.field_type, raw);
          let control;
          switch (c.field_type) {
            case "long_text":
              control = (
                <textarea
                  name={name}
                  defaultValue={value}
                  rows={3}
                  className={input}
                />
              );
              break;
            case "yes_no":
              control = (
                <select
                  name={name}
                  defaultValue={
                    /^(true|yes)$/i.test(raw)
                      ? "True"
                      : /^(false|no)$/i.test(raw)
                        ? "False"
                        : ""
                  }
                  className={input}
                >
                  <option value="">-</option>
                  <option value="True">Yes</option>
                  <option value="False">No</option>
                </select>
              );
              break;
            case "select":
              control = (
                <select name={name} defaultValue={raw} className={input}>
                  <option value="">-</option>
                  {raw && !(c.options ?? []).includes(raw) ? (
                    <option value={raw}>{raw}</option>
                  ) : null}
                  {(c.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              );
              break;
            case "multi_select": {
              const chosen = raw.split(/;\s*/).filter(Boolean);
              control = (
                <div className="flex flex-wrap gap-x-4 gap-y-1 py-1">
                  {(c.options ?? []).map((o) => (
                    <label
                      key={o}
                      className="flex items-center gap-1.5 text-sm"
                    >
                      <input
                        type="checkbox"
                        name={name}
                        value={o}
                        defaultChecked={chosen.includes(o)}
                      />
                      {o}
                    </label>
                  ))}
                </div>
              );
              break;
            }
            default: {
              const type =
                c.field_type === "date"
                  ? "date"
                  : c.field_type === "datetime"
                    ? "datetime-local"
                    : c.field_type === "time"
                      ? "time"
                      : ["number", "currency", "percent"].includes(c.field_type)
                        ? "number"
                        : "text";
              control = (
                <input
                  name={name}
                  type={type}
                  step={type === "number" ? "any" : undefined}
                  defaultValue={value}
                  required={f.required}
                  className={input}
                />
              );
            }
          }
          return (
            <label key={i} className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                {c.label}
                {f.required ? <span className="text-danger"> *</span> : null}
              </span>
              {control}
              {c.tooltip ? (
                <span className="mt-1 block text-xs text-ink-faint">
                  {c.tooltip}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <button
          type="submit"
          className="h-8 rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
        >
          Save
        </button>
        <Link
          href={`/trakkt/${dealId}?form=${formId}`}
          scroll={false}
          className="text-sm text-ink-muted hover:text-ink"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
