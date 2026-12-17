/**
 * Deal tags (Trakkt T15). Pure helpers, unit tested without a database.
 * Tag names are the customer's own; nothing here is a fixed list.
 */

export interface Tag {
  id: string;
  name: string;
}

/** Tidies a typed tag name: single spaces, trimmed, at most 50 characters. */
export function cleanTagName(raw: FormDataEntryValue | null): string | null {
  const v = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
  return v === "" ? null : v;
}

/** An existing tag with the same name, ignoring case. */
export function findTag(tags: Tag[], name: string): Tag | undefined {
  const n = name.toLowerCase();
  return tags.find((t) => t.name.toLowerCase() === n);
}

/** Tags not yet on the deal, A-Z. */
export function tagsToAdd(all: Tag[], onDealIds: string[]): Tag[] {
  const on = new Set(onDealIds);
  return all
    .filter((t) => !on.has(t.id))
    .sort((a, b) => a.name.localeCompare(b.name));
}
