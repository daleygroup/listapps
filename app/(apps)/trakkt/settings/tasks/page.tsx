import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import { addTaskList } from "@/lib/services/task-list-settings-actions";
import { taskListOptions } from "@/lib/services/task-list-options";
import { SideSelect, startsText, TriggerSelect } from "./fields";

export const metadata = { title: "Task lists" };

const SIDE_LABEL: Record<string, string> = {
  all: "Buyers and sellers",
  buyer: "Buyers only",
  seller: "Sellers only",
};

type List = {
  id: string;
  name: string;
  applies_to: string;
  trigger_type: string;
  trigger_value: string | null;
  archived: boolean;
};

/** The account's task lists: what starts each one and how many tasks it has. */
export default async function TaskListsSettings({
  searchParams,
}: PageProps<"/trakkt/settings/tasks">) {
  const sp = await searchParams;
  const showArchived = sp.archived === "1";
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: lists }, { data: templates }, opts] = await Promise.all([
    supabase
      .from("task_lists")
      .select("id, name, applies_to, trigger_type, trigger_value, archived")
      .in("account_id", accountIds)
      .order("sort_order")
      .order("name")
      .returns<List[]>(),
    supabase
      .from("task_templates")
      .select("task_list_id")
      .in("account_id", accountIds)
      .eq("archived", false)
      .not("task_list_id", "is", null)
      .limit(20000),
    taskListOptions(supabase, accountIds),
  ]);
  const count = new Map<string, number>();
  for (const t of templates ?? [])
    count.set(t.task_list_id!, (count.get(t.task_list_id!) ?? 0) + 1);
  const all = lists ?? [];
  const archivedCount = all.filter((l) => l.archived).length;
  const rows = all.filter((l) => l.archived === showArchived);

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/tasks" />
      <Banner error={error} />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Task lists</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Sets of tasks that go on a deal together. A list can start on its own
          when a deal reaches a stage or status, or when a field is filled in.
          Open a list to change its tasks and due dates.
        </p>
      </div>

      <form
        action={addTaskList}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_11rem_auto] sm:items-end"
      >
        <In label="New task list" name="name" required />
        <TriggerSelect groups={opts.triggerGroups} />
        <SideSelect />
        <Btn>Add</Btn>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-ink-soft">
          {rows.length} {showArchived ? "archived" : "active"}{" "}
          {rows.length === 1 ? "list" : "lists"}
        </span>
        {showArchived ? (
          <Link href="/trakkt/settings/tasks" className="text-link">
            Show active lists
          </Link>
        ) : archivedCount ? (
          <Link href="/trakkt/settings/tasks?archived=1" className="text-link">
            Show archived ({archivedCount})
          </Link>
        ) : null}
      </div>

      <ul className="overflow-hidden rounded-card border border-border bg-surface">
        {rows.map((l, i) => (
          <li
            key={l.id}
            className={`border-b border-border last:border-b-0 ${i % 2 ? "bg-surface-muted" : ""}`}
          >
            <Link
              href={`/trakkt/settings/tasks/${l.id}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-link-wash"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium [overflow-wrap:anywhere]">
                  {l.name}
                </span>
                <span className="block text-ink-soft">
                  {startsText(l, opts.labels)} ·{" "}
                  {SIDE_LABEL[l.applies_to] ?? l.applies_to}
                </span>
              </span>
              <span className="text-ink-soft">
                {count.get(l.id) ?? 0}{" "}
                {count.get(l.id) === 1 ? "task" : "tasks"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
