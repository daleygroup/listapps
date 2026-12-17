/**
 * T4 / T21: task lists that start on their own. Each list may carry a
 * trigger from the account's own setup (imported from Sisu or set in
 * Customize): "stage:<stage name>", "status:<status>" or "field:<field key>".
 * A trigger fires when a deal newly reaches it; nothing is hardcoded.
 */
export type DealState = {
  stageName: string | null;
  status: string;
  custom: Record<string, unknown>;
};

export type TriggerList = {
  id: string;
  applies_to: string | null;
  trigger_type: string | null;
  trigger_value: string | null;
};

/** A field counts as set when it has a value that is not a "no". */
export function fieldIsSet(v: unknown): boolean {
  if (typeof v !== "string") return v === true;
  const t = v.trim();
  return t !== "" && !/^(false|no|0)$/i.test(t);
}

export function sideMatches(appliesTo: string | null, side: string): boolean {
  if (!appliesTo || appliesTo === "all") return true;
  return side === "dual" || appliesTo === side;
}

/** The lists whose trigger the deal newly reached between before and after. */
export function firedLists(
  lists: readonly TriggerList[],
  side: string,
  before: DealState,
  after: DealState,
): string[] {
  const out: string[] = [];
  for (const l of lists) {
    if (!l.trigger_value || !sideMatches(l.applies_to, side)) continue;
    const v = l.trigger_value;
    let fired = false;
    if (l.trigger_type === "stage")
      fired = after.stageName === v && before.stageName !== v;
    else if (l.trigger_type === "status")
      fired = after.status === v && before.status !== v;
    else if (l.trigger_type === "field")
      fired = fieldIsSet(after.custom[v]) && !fieldIsSet(before.custom[v]);
    if (fired) out.push(l.id);
  }
  return out;
}
