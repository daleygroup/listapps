import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import {
  addTaskTemplate,
  archiveTaskTemplate,
  moveTaskTemplate,
  setTaskListArchived,
  updateTaskList,
  updateTaskTemplate,
} from "@/lib/services/task-list-settings-actions";
import { taskListOptions } from "@/lib/services/task-list-options";
import { dueText, triggerKey } from "@/lib/task-list-settings";
import { DueFields, SideSelect, startsText, TriggerSelect } from "../fields";

export const metadata = { title: "Task list" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink disabled:opacity-40";
const SIDE_LABEL: Record<string, string> = {
  all: "Buyers and sellers",
  buyer: "Buyers only",
  seller: "Sellers only",
};

type Template = {
  id: string;
  name: string;
  description: string | null;
  applies_to: string;
  due_offset_days: number | null;
  due_anchor: string | null;
};

/** One task list: its settings and its tasks, in order. */
export default async function TaskListSettings({
  params,
  searchParams,
}: PageProps<"/trakkt/settings/tasks/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: list }, { data: templates }, opts] = await Promise.all([
    supabase
      .from("task_lists")
      .select(
        "id, name, description, applies_to, trigger_type, trigger_value, archived, account_id",
      )
      .eq("id", id)
      .in("account_id", accountIds)
      .maybeSingle(),
    supabase
      .from("task_templates")
      .select("id, name, description, applies_to, due_offset_days, due_anchor")
      .eq("task_list_id", id)
      .eq("archived", false)
      .order("sort_order")
      .order("created_at")
      .returns<Template[]>(),
    taskListOptions(supabase, accountIds),
  ]);
  if (!list) notFound();
  const rows = templates ?? [];
  const editingList = edit === "list";

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/tasks" />
      <Banner error={error} />

      <div>
        <Link href="/trakkt/settings/tasks" className="text-sm text-link">
          All task lists
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
          {list.name}
          {list.archived ? (
            <span className="ml-2 align-middle text-sm font-normal text-ink-soft">
              (archived)
            </span>
          ) : null}
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          {startsText(list, opts.labels)} ·{" "}
          {SIDE_LABEL[list.applies_to] ?? list.applies_to} · {rows.length}{" "}
          {rows.length === 1 ? "task" : "tasks"}
        </p>
        {list.description && !editingList ? (
          <p className="mt-2 text-sm">{list.description}</p>
        ) : null}
      </div>

      {editingList ? (
        <form
          action={updateTaskList}
          className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2"
        >
          <input type="hidden" name="id" value={list.id} />
          <In label="Name" name="name" defaultValue={list.name} required />
          <TriggerSelect
            groups={opts.triggerGroups}
            value={triggerKey(list.trigger_type, list.trigger_value)}
          />
          <SideSelect value={list.applies_to} />
          <In
            label="Note (optional)"
            name="description"
            defaultValue={list.description ?? ""}
          />
          <span className="flex gap-2 sm:col-span-2">
            <Btn>Save</Btn>
            <Link
              href={`/trakkt/settings/tasks/${list.id}`}
              className={`${small} flex items-center`}
            >
              Cancel
            </Link>
          </span>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/trakkt/settings/tasks/${list.id}?edit=list`}
            className={small}
          >
            Edit list
          </Link>
          <form action={setTaskListArchived}>
            <input type="hidden" name="id" value={list.id} />
            <input
              type="hidden"
              name="archived"
              value={list.archived ? "0" : "1"}
            />
            <button className={small}>
              {list.archived ? "Restore list" : "Archive list"}
            </button>
          </form>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Tasks</h2>
        <ol className="overflow-hidden rounded-card border border-border bg-surface">
          {rows.map((t, i) => (
            <li
              key={t.id}
              className={`border-b border-border px-4 py-3 last:border-b-0 ${i % 2 ? "bg-surface-muted" : ""}`}
            >
              {edit === t.id ? (
                <form action={updateTaskTemplate} className="grid gap-3">
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="task_list_id" value={list.id} />
                  <In label="Task" name="name" defaultValue={t.name} required />
                  <In
                    label="Details (optional)"
                    name="description"
                    defaultValue={t.description ?? ""}
                  />
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_11rem]">
                    <DueFields
                      anchors={opts.anchorOptions}
                      offset={t.due_offset_days}
                      anchor={t.due_anchor}
                    />
                    <SideSelect value={t.applies_to} />
                  </div>
                  <span className="flex gap-2">
                    <Btn>Save</Btn>
                    <Link
                      href={`/trakkt/settings/tasks/${list.id}`}
                      className={`${small} flex items-center`}
                    >
                      Cancel
                    </Link>
                  </span>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="w-6 text-ink-soft">{i + 1}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium [overflow-wrap:anywhere]">
                      {t.name}
                    </span>
                    <span className="block text-ink-soft">
                      {dueText(t.due_offset_days, t.due_anchor, opts.labels)}
                      {t.applies_to !== "all"
                        ? ` · ${SIDE_LABEL[t.applies_to]}`
                        : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {(["up", "down"] as const).map((dir) => (
                      <form key={dir} action={moveTaskTemplate}>
                        <input type="hidden" name="id" value={t.id} />
                        <input
                          type="hidden"
                          name="task_list_id"
                          value={list.id}
                        />
                        <input type="hidden" name="dir" value={dir} />
                        <button
                          className={small}
                          disabled={
                            dir === "up" ? i === 0 : i === rows.length - 1
                          }
                          aria-label={`Move ${t.name} ${dir}`}
                        >
                          {dir === "up" ? "Up" : "Down"}
                        </button>
                      </form>
                    ))}
                    <Link
                      href={`/trakkt/settings/tasks/${list.id}?edit=${t.id}`}
                      className={small}
                    >
                      Edit
                    </Link>
                    <form action={archiveTaskTemplate}>
                      <input type="hidden" name="id" value={t.id} />
                      <input
                        type="hidden"
                        name="task_list_id"
                        value={list.id}
                      />
                      <button className={small}>Archive</button>
                    </form>
                  </span>
                </div>
              )}
            </li>
          ))}
          {rows.length === 0 ? (
            <li className="px-4 py-3 text-sm text-ink-soft">No tasks yet.</li>
          ) : null}
        </ol>

        <form
          action={addTaskTemplate}
          className="grid gap-3 rounded-card border border-border bg-surface p-4"
        >
          <input type="hidden" name="task_list_id" value={list.id} />
          <In label="New task" name="name" required />
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_11rem_auto] md:items-end">
            <DueFields anchors={opts.anchorOptions} />
            <SideSelect />
            <Btn>Add task</Btn>
          </div>
        </form>
      </section>
    </div>
  );
}
