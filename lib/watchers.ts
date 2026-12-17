/**
 * Deal watchers (Trakkt T16): teammates who follow a deal. Pure helpers,
 * unit tested without a database. Notifications for watchers arrive later;
 * today the list shows who is following and lets people follow or stop.
 */

export interface Person {
  id: string;
  name: string;
}

/** Teammates who could still be added: not already watching, A-Z. */
export function watcherCandidates(
  members: Person[],
  watchingIds: string[],
): Person[] {
  const watching = new Set(watchingIds);
  return members
    .filter((m) => !watching.has(m.id))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The person to add. Only someone on the signed-in person's own teams may
 * be added; anything else (a forged id, an empty value) is refused.
 */
export function pickWatcher(
  raw: FormDataEntryValue | null,
  members: Person[],
): string | null {
  const id = String(raw ?? "").trim();
  return members.some((m) => m.id === id) ? id : null;
}
