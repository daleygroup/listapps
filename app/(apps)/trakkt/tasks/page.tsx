import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { address, fullName, shortDate } from "@/lib/format";
import { setTaskStatus } from "@/lib/services/trakkt-actions";
import { TaskForm } from "@/components/apps/task-form";

export const metadata = { title: "Tasks" };

type Task = {
  id: string;
  name: string;
  status: string;
  due_on: string | null;
  assignee_user_id: string | null;
  transaction: {
    id: string;
    address_line1: string | null;
    city: string | null;
  } | null;
  contact: {
    id: string;
    first_name: string | null;
    last_name: string | null;
  } | null;
  assignee: { full_name: string | null; email: string } | null;
};

/**
 * Every open task, whether it belongs to a deal, a person, or both.
 * Defaults to the tasks assigned to the signed-in person.
 */
export default async function TasksPage({
  searchParams,
}: PageProps<"/trakkt/tasks">) {
  const { who } = await searchParams;
  const everyone = who === "all";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const meId = (await supabase.auth.getUser()).data.user?.id;
  const today = new Date().toISOString().slice(0, 10);

  let query = supabase
    .from("tasks")
    .select(
      "id, name, status, due_on, assignee_user_id, transaction:transactions(id, address_line1, city), contact:contacts(id, first_name, last_name), assignee:users!tasks_assignee_user_id_fkey(full_name, email)",
    )
    .in("account_id", accountIds)
    .in("status", ["to_do", "waiting"]);
  if (!everyone && meId) query = query.eq("assignee_user_id", meId);
  const [{ data, error }, members, { data: deals }, { data: contacts }] =
    await Promise.all([
      query
        .order("due_on", { nullsFirst: false })
        .limit(1000)
        .returns<Task[]>(),
      myTeamMembers(supabase, accountIds),
      supabase
        .from("transactions")
        .select("id, address_line1, city")
        .in("account_id", accountIds)
        .in("status", [
          "pipeline",
          "appointment_met",
          "signed",
          "live_listing",
          "pending",
        ])
        .order("address_line1")
        .limit(500),
      supabase
        .from("contacts")
        .select("id, first_name, last_name")
        .in("account_id", accountIds)
        .eq("status", "active")
        .order("last_name", { nullsFirst: false })
        .limit(2000),
    ]);

  const tasks = data ?? [];
  const overdue = tasks.filter((t) => t.due_on && t.due_on < today);
  const dueToday = tasks.filter((t) => t.due_on === today);
  const upcoming = tasks.filter((t) => t.due_on && t.due_on > today);
  const noDate = tasks.filter((t) => !t.due_on);
  const sections: [string, Task[]][] = [
    ["Overdue", overdue],
    ["Today", dueToday],
    ["Upcoming", upcoming],
    ["No due date", noDate],
  ];

  const tab = (on: boolean) =>
    `rounded-full px-3 py-1 text-sm ${on ? "bg-primary text-primary-ink" : "border border-border text-ink-muted hover:text-ink"}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tasks</h1>
          <p className="text-sm text-ink-muted">
            {tasks.length} open · {overdue.length} overdue
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/trakkt/tasks" className={tab(!everyone)}>
            Mine
          </Link>
          <Link href="/trakkt/tasks?who=all" className={tab(everyone)}>
            Everyone
          </Link>
        </div>
      </div>
      <section className="rounded-card border border-border bg-surface p-3">
        <TaskForm
          deals={(deals ?? []).map((d) => ({ value: d.id, label: address(d) }))}
          contacts={(contacts ?? []).map((c) => ({
            value: c.id,
            label: fullName(c) || "Unnamed",
          }))}
          members={members}
          meId={meId}
        />
      </section>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}
      {tasks.length === 0 && !error ? (
        <p className="text-sm text-ink-muted">No open tasks.</p>
      ) : null}
      {sections
        .filter(([, list]) => list.length)
        .map(([label, list]) => (
          <section
            key={label}
            className="rounded-card border border-border bg-surface p-4"
          >
            <h2
              className={`mb-3 font-semibold ${label === "Overdue" ? "text-danger" : ""}`}
            >
              {label} ({list.length})
            </h2>
            <ul className="divide-y divide-border">
              {list.map((t) => (
                <li key={t.id} className="flex items-start gap-3 py-2 text-sm">
                  <form action={setTaskStatus}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="status" value="done" />
                    <button
                      title="Mark done"
                      className="mt-0.5 h-5 w-5 rounded border border-primary hover:bg-surface-muted"
                    />
                  </form>
                  <div className="min-w-0 flex-1">
                    <div>{t.name}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                      {t.transaction ? (
                        <Link
                          href={`/trakkt/${t.transaction.id}`}
                          className="hover:text-primary"
                        >
                          Deal: {address(t.transaction)}
                        </Link>
                      ) : null}
                      {t.contact ? (
                        <Link
                          href={`/pulse/${t.contact.id}`}
                          className="hover:text-primary"
                        >
                          Person: {fullName(t.contact) || "Unnamed"}
                        </Link>
                      ) : null}
                      {everyone && t.assignee ? (
                        <span>
                          Assigned to {t.assignee.full_name || t.assignee.email}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <form action={setTaskStatus}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="status" value="not_needed" />
                    <button className="text-xs text-ink-muted hover:text-ink">
                      Not needed
                    </button>
                  </form>
                  {t.due_on ? (
                    <span
                      className={`text-xs ${t.due_on < today ? "font-medium text-danger" : "text-ink-muted"}`}
                    >
                      {shortDate(t.due_on)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
