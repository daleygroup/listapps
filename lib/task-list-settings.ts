/**
 * Helpers for Customize > Task lists. A list's "starts when" is stored as
 * trigger_type plus trigger_value; the form sends both as one value,
 * "stage:<name>", "status:<key>", "field:<key>" or "manual".
 */
export const TRIGGER_TYPES = ["stage", "status", "field"] as const;

export function parseTrigger(raw: unknown): {
  trigger_type: string;
  trigger_value: string | null;
} {
  const s = typeof raw === "string" ? raw : "";
  const at = s.indexOf(":");
  const type = at > 0 ? s.slice(0, at) : "";
  const value = at > 0 ? s.slice(at + 1).trim() : "";
  if ((TRIGGER_TYPES as readonly string[]).includes(type) && value)
    return { trigger_type: type, trigger_value: value };
  return { trigger_type: "manual", trigger_value: null };
}

export function triggerKey(type: string | null, value: string | null) {
  return type && type !== "manual" && value ? `${type}:${value}` : "manual";
}

/** A readable name for a stored key such as "home_inspection_date". */
export function keyLabel(key: string, labels: Record<string, string>) {
  if (labels[key]) return labels[key];
  if (key === "created") return "The day the list is added";
  const words = key.replace(/^f_/, "").replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "3 days after Under contract date", "On Closed date", "No due date". */
export function dueText(
  offset: number | null,
  anchor: string | null,
  labels: Record<string, string>,
) {
  if (!anchor || offset == null) return "No due date";
  const name = keyLabel(anchor, labels);
  if (offset === 0) return `On ${name}`;
  const n = Math.abs(offset);
  return `${n} ${n === 1 ? "day" : "days"} ${offset > 0 ? "after" : "before"} ${name}`;
}
