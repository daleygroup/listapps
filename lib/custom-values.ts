/**
 * Applies submitted account-defined field values (inputs named "cf:<key>")
 * to a stored custom object, in the shapes the Sisu import used: dates
 * YYYY-MM-DD, date-times "YYYY-MM-DD HH:MM:SS", several choices joined
 * with "; ". A blank value removes the key.
 */
export function applyCustomValues(
  current: Record<string, unknown>,
  form: FormData,
  keysRaw: string,
): Record<string, unknown> {
  const custom = { ...current };
  const keys = keysRaw.split(",").filter((k) => /^[a-z][a-z0-9_]*$/.test(k));
  for (const k of keys) {
    const all = form.getAll(`cf:${k}`).map((v) => String(v).trim());
    let v = all.filter(Boolean).join("; ");
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))
      v = `${v.replace("T", " ")}:00`;
    if (v === "") delete custom[k];
    else custom[k] = v;
  }
  return custom;
}
