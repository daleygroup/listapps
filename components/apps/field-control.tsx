/** One input for an account-defined field, in the stored shapes the Sisu import used. */
export type FieldDef = {
  field_key: string;
  label: string;
  field_type: string;
  tooltip: string | null;
  options: string[] | null;
};

export const fieldInputClass =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-1.5 text-sm outline-none focus:border-link";
const input = fieldInputClass;

/** Turns a stored value into what an <input> of that type expects. */
export function forInput(type: string, raw: string) {
  if (!raw) return "";
  if (type === "date") return raw.slice(0, 10);
  if (type === "datetime") return raw.slice(0, 16).replace(" ", "T");
  if (type === "time") return raw.slice(0, 5);
  if (type === "currency" || type === "number" || type === "percent")
    return raw.replace(/[$,%\s]/g, "");
  return raw;
}

export function FieldControl({
  field: c,
  raw,
  required = false,
}: {
  field: FieldDef;
  raw: string;
  required?: boolean;
}) {
  const name = `cf:${c.field_key}`;
  const value = forInput(c.field_type, raw);
  let control;
  switch (c.field_type) {
    case "long_text":
      control = (
        <textarea name={name} defaultValue={value} rows={3} className={input} />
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
            <label key={o} className="flex items-center gap-1.5 text-sm">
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
          required={required}
          className={input}
        />
      );
    }
  }
  return control;
}
