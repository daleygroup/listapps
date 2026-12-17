/**
 * P30: agent activity report. Counts what each team member logged in a
 * period: calls, texts, emails, meetings and notes from activities, plus
 * tasks they marked done. Members with nothing logged still show, at zero.
 */
export const ACTIVITY_COLUMNS = [
  { key: "call", label: "Calls" },
  { key: "text", label: "Texts" },
  { key: "email", label: "Emails" },
  { key: "meeting", label: "Meetings" },
  { key: "note", label: "Notes" },
  { key: "tasks", label: "Tasks done" },
  { key: "total", label: "Total" },
] as const;
export type ActivityKey = (typeof ACTIVITY_COLUMNS)[number]["key"];

export type AgentRow = { id: string; name: string } & Record<
  ActivityKey,
  number
>;

const zero = () =>
  Object.fromEntries(ACTIVITY_COLUMNS.map((c) => [c.key, 0])) as Record<
    ActivityKey,
    number
  >;

export function activityByAgent(
  members: readonly { id: string; name: string }[],
  activities: readonly { user_id: string | null; kind: string }[],
  doneTasks: readonly { completed_by_user_id: string | null }[],
): AgentRow[] {
  const rows = new Map<string, AgentRow>();
  for (const m of members)
    rows.set(m.id, { id: m.id, name: m.name, ...zero() });
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) {
      r = { id, name: "Former team member", ...zero() };
      rows.set(id, r);
    }
    return r;
  };
  for (const a of activities) {
    if (!a.user_id) continue;
    const key = ACTIVITY_COLUMNS.find((c) => c.key === a.kind)?.key;
    if (!key) continue;
    const r = row(a.user_id);
    r[key]++;
    r.total++;
  }
  for (const t of doneTasks) {
    if (!t.completed_by_user_id) continue;
    const r = row(t.completed_by_user_id);
    r.tasks++;
    r.total++;
  }
  return [...rows.values()];
}

export function sortAgents(rows: AgentRow[], key: ActivityKey | "name") {
  return [...rows].sort((a, b) =>
    key === "name"
      ? a.name.localeCompare(b.name)
      : b[key] - a[key] || a.name.localeCompare(b.name),
  );
}
