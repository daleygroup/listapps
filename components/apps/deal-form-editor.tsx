import Link from "next/link";
import { saveDealForm } from "@/lib/services/trakkt-settings-actions";
import { STANDARD_LABEL } from "@/lib/trakkt-fields";
import { FieldControl } from "@/components/apps/field-control";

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
          const control = (
            <FieldControl
              field={c}
              raw={custom[c.field_key] ?? ""}
              required={f.required}
            />
          );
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
