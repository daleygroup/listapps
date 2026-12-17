/**
 * T11: the required-document checklist on a deal. Uses the account's own
 * document types (imported from Sisu, editable later): every required type
 * whose client type is "all" or matches the deal's side, grouped by the
 * account's own categories, in the order the categories first appear.
 */
export type DocType = {
  id: string;
  name: string;
  category: string | null;
  client_type: string | null;
  required: boolean;
};
export type ChecklistItem = DocType & {
  uploaded: number;
  approved: boolean;
};

export function appliesToSide(
  clientType: string | null,
  side: string,
): boolean {
  const t = (clientType ?? "all").toLowerCase();
  if (t === "all" || t === "") return true;
  if (side === "dual") return t === "buyer" || t === "seller";
  return t === side;
}

export function docChecklist(
  types: readonly DocType[],
  side: string,
  docs: readonly { document_type_id: string | null; review_status: string }[],
): { category: string; items: ChecklistItem[] }[] {
  const groups = new Map<string, ChecklistItem[]>();
  for (const t of types) {
    if (!t.required || !appliesToSide(t.client_type, side)) continue;
    const mine = docs.filter((d) => d.document_type_id === t.id);
    const item = {
      ...t,
      uploaded: mine.length,
      approved: mine.some((d) => d.review_status === "approved"),
    };
    const key = t.category?.trim() || "Other";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].map(([category, items]) => ({
    category,
    items: items.sort((a, b) => a.name.localeCompare(b.name)),
  }));
}
