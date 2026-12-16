import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { address, shortDate } from "@/lib/format";
import { setTaskStatus } from "@/lib/services/trakkt-actions";
import { addTask } from "@/lib/services/crm-actions";
import { Btn } from "@/components/apps/ui";

export const metadata = { title: "Tasks" };

type Task = {
  id: string;
  name: string;
  status: string;
  due_on: string | null;
  transaction: {
    id: string;
    address_line1: string | null;
    city: string | null;
  } | null;
};

export default async function TasksPage() {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, name, status, due_on, transaction:transactions(id, address_line1, city)",
    )
    .in("account_id", accountIds)
    .in("status", ["to_do", "waiting"])
    .order("due_on", { nullsFirst: false })
    .limit(500)
    .returns<Task[]>();

  const groups = new Map<
    string,
    { label: string; id?: string; tasks: Task[] }
  >();
  for (const t of data ?? []) {
    const key = t.transaction?.id ?? "none";
    if (!groups.has(key))
      groups.set(key, {
        label: t.transaction ? address(t.transaction) : "Not linked to a deal",
        id: t.transaction?.id,
        tasks: [],
      });
    groups.get(key)!.tasks.push(t);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Open tasks</h1>
        <p className="text-sm text-ink-muted">
          {data?.length ?? 0} open across {groups.size} deals
        </p>
      </div>
      <form
        action={addTask}
        className="flex flex-wrap gap-2 rounded-card border border-border bg-surface p-3"
      >
        <input
          name="name"
          required
          placeholder="New task"
          className="min-w-0 flex-1 rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <input
          name="due_on"
          type="date"
          className="rounded-control border border-border bg-surface px-3 py-2 text-sm"
        />
        <Btn>Add task</Btn>
      </form>
      {error ? <p className="text-sm text-danger">{error.message}</p> : null}
      {[...groups.values()].map((g) => (
        <section
          key={g.label}
          className="rounded-card border border-border bg-surface p-4"
        >
          <h2 className="mb-3 font-semibold">
            {g.id ? (
              <Link href={`/trakkt/${g.id}`} className="hover:text-primary">
                {g.label}
              </Link>
            ) : (
              g.label
            )}
          </h2>
          <ul className="space-y-2">
            {g.tasks.map((t) => (
              <li key={t.id} className="flex items-start gap-3 text-sm">
                <form action={setTaskStatus}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="status" value="done" />
                  <button
                    title="Mark done"
                    className="mt-0.5 h-5 w-5 rounded border border-primary hover:bg-surface-muted"
                  />
                </form>
                <div className="flex-1">{t.name}</div>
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
                    {t.due_on < today ? "Overdue " : ""}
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
