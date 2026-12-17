import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds, myTeamMembers } from "@/lib/services/my-accounts";
import { address, fullName } from "@/lib/format";
import { setTaskStatus } from "@/lib/services/trakkt-actions";
import { DueChip } from "@/components/apps/due-chip";
import { todayIn } from "@/lib/due";
import { accountZone } from "@/lib/services/account-zone";
import { TaskForm } from "@/components/apps/task-form";
import {
  ColumnChooser,
  PhoneSort,
  SortTh,
  type ListColumn,
} from "@/components/list/list-rule";
import { readListParams, sortRows, type SortDir } from "@/lib/list-sort";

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

const COLUMNS = [
  { key: "task", label: "Task" },
  { key: "deal", label: "Deal" },
  { key: "person", label: "Person" },
  { key: "assignee", label: "Assigned to" },
  { key: "due", label: "Due", words: ["soonest first", "latest first"] },
] as const satisfies readonly ListColumn<string>[];
type ColKey = (typeof COLUMNS)[number]["key"];
const KEYS = COLUMNS.map((c) => c.key);
const LINKS = [
  ["", "Deals and people"],
  ["deal", "On a deal"],
  ["person", "On a person"],
] as const;

/**
 * Every open task, whether it belongs to a deal, a person, or both. Trakkt
 * shows them all; Pulse (people) shows only tasks on a person.
 * Defaults to the tasks assigned to the signed-in person. Follows the list
 * rule: grouped by when it is due until a column title is clicked, then one
 * list sorted by that column either way; search, filters, column chooser,
 * alternating rows.
 */
export async function TasksList({
  sp,
  basePath,
  people = false,
}: {
  sp: Record<string, string | string[] | undefined>;
  basePath: string;
  people?: boolean;
}) {
  const columns = people ? COLUMNS.filter((c) => c.key !== "deal") : COLUMNS;
  const everyone = sp.who === "all";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const on = people
    ? ""
    : LINKS.some(([k]) => k === sp.on)
      ? String(sp.on)
      : "";
  const { sort, cols, colsParam } = readListParams(
    sp,
    people ? KEYS.filter((k) => k !== "deal") : KEYS,
    "task",
  );
  const shown = columns.filter((c) => cols.includes(c.key));
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const meId = (await supabase.auth.getUser()).data.user?.id;
  const zone = await accountZone(supabase, accountIds[0] ?? "");
  const today = todayIn(zone);

  let query = supabase
    .from("tasks")
    .select(
      "id, name, status, due_on, assignee_user_id, transaction:transactions(id, address_line1, city), contact:contacts(id, first_name, last_name), assignee:users!tasks_assignee_user_id_fkey(full_name, email)",
    )
    .in("account_id", accountIds)
    .in("status", ["to_do", "waiting"]);
  if (!everyone && meId) query = query.eq("assignee_user_id", meId);
  if (people) query = query.not("contact_id", "is", null);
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

  const all = data ?? [];
  const personName = (t: Task) =>
    t.contact ? fullName(t.contact) || "Unnamed" : "";
  const assigneeName = (t: Task) =>
    t.assignee ? t.assignee.full_name || t.assignee.email : "";
  const tasks = all.filter(
    (t) =>
      (!on || (on === "deal" ? !!t.transaction : !!t.contact)) &&
      (!q ||
        t.name.toLowerCase().includes(q) ||
        (t.transaction ? address(t.transaction) : "")
          .toLowerCase()
          .includes(q) ||
        personName(t).toLowerCase().includes(q)),
  );
  const overdue = tasks.filter((t) => t.due_on && t.due_on < today);
  const value = (t: Task, key: ColKey) =>
    key === "task"
      ? t.name
      : key === "deal"
        ? t.transaction
          ? address(t.transaction)
          : ""
        : key === "person"
          ? personName(t)
          : key === "assignee"
            ? assigneeName(t)
            : t.due_on;
  const groups: [string, Task[]][] = sort
    ? [["", sortRows(tasks, (t) => value(t, sort.key), sort.dir)]]
    : [
        ["Overdue", overdue],
        ["Today", tasks.filter((t) => t.due_on === today)],
        ["Upcoming", tasks.filter((t) => t.due_on && t.due_on > today)],
        ["No due date", tasks.filter((t) => !t.due_on)],
      ];

  const base = {
    who: everyone ? "all" : "",
    q,
    on,
    sort: sort?.key ?? "",
    dir: sort?.dir ?? "",
    cols: colsParam,
  };
  const href = (over: Partial<typeof base>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over }))
      if (v) params.set(k, v);
    const qs = params.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  const tab = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm ${active ? "bg-primary text-primary-ink" : "border border-border text-ink-soft hover:text-ink"}`;
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-app-icon bg-app-tint font-semibold text-app-ink" : "border-border bg-surface text-ink-soft hover:text-ink"}`;

  const doneButton = (t: Task) => (
    <form action={setTaskStatus}>
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="status" value="done" />
      <button
        title="Mark done"
        aria-label={`Mark done: ${t.name}`}
        className="mt-0.5 h-5 w-5 rounded border border-primary hover:bg-surface-muted"
      />
    </form>
  );
  const notNeeded = (t: Task) => (
    <form action={setTaskStatus}>
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="status" value="not_needed" />
      <button className="whitespace-nowrap text-xs text-ink-soft hover:text-ink">
        Not needed
      </button>
    </form>
  );
  const dealLink = (t: Task) =>
    t.transaction ? (
      <Link href={`/trakkt/${t.transaction.id}`} className="hover:text-link">
        {address(t.transaction)}
      </Link>
    ) : null;
  const personLink = (t: Task) =>
    t.contact ? (
      <Link href={`/pulse/${t.contact.id}`} className="hover:text-link">
        {personName(t)}
      </Link>
    ) : null;
  const cell = (t: Task, key: ColKey) =>
    key === "task" ? (
      <span className="font-medium">{t.name}</span>
    ) : key === "deal" ? (
      dealLink(t)
    ) : key === "person" ? (
      personLink(t)
    ) : key === "assignee" ? (
      assigneeName(t)
    ) : t.due_on ? (
      <DueChip date={t.due_on} zone={zone} />
    ) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tasks</h1>
          <p className="text-sm text-ink-soft">
            {tasks.length} open · {overdue.length} overdue
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={href({ who: "" })} className={tab(!everyone)}>
            Mine
          </Link>
          <Link href={href({ who: "all" })} className={tab(everyone)}>
            Everyone
          </Link>
        </div>
      </div>
      <section className="rounded-card border border-border bg-surface p-3">
        <TaskForm
          deals={
            people
              ? undefined
              : (deals ?? []).map((d) => ({ value: d.id, label: address(d) }))
          }
          contacts={(contacts ?? []).map((c) => ({
            value: c.id,
            label: fullName(c) || "Unnamed",
          }))}
          members={members}
          meId={meId}
          personRequired={people}
        />
      </section>

      <form className="flex flex-wrap gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder={
            people ? "Search task or person" : "Search task, deal or person"
          }
          aria-label={
            people ? "Search task or person" : "Search task, deal or person"
          }
          className="h-tap min-w-0 flex-1 rounded-control border border-border bg-surface px-3 text-base"
        />
        {Object.entries({ ...base, q: "" })
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
        <button className="h-tap rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover">
          Search
        </button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        {(people ? [] : LINKS).map(([k, label]) => (
          <Link
            key={k}
            href={href({ on: k })}
            aria-current={on === k ? "true" : undefined}
            className={chip(on === k)}
          >
            {label}
          </Link>
        ))}
        {sort ? (
          <Link
            href={href({ sort: "", dir: "" })}
            className="text-sm font-semibold text-link"
          >
            Group by due date
          </Link>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <PhoneSort
            columns={columns}
            value={sort ? `${sort.key}.${sort.dir}` : "due.asc"}
            hidden={{ ...base, sort: "", dir: "" }}
          />
          <ColumnChooser
            optional={columns.filter((c) => c.key !== "task")}
            shown={cols}
            required="task"
            hidden={{ ...base, cols: "" }}
          />
        </div>
      </div>

      {error ? <p className="text-sm text-danger">{error.message}</p> : null}
      {tasks.length === 0 && !error ? (
        <p className="text-sm text-ink-soft">No open tasks.</p>
      ) : null}

      {groups
        .filter(([, list]) => list.length)
        .map(([label, list]) => (
          <section key={label || "sorted"} className="space-y-2">
            {label ? (
              <h2
                className={`font-semibold ${label === "Overdue" ? "text-danger" : ""}`}
              >
                {label} ({list.length})
              </h2>
            ) : null}
            <ul className="overflow-hidden rounded-card border border-border bg-surface md:hidden">
              {list.map((t) => (
                <li
                  key={t.id}
                  className="flex items-start gap-3 px-3 py-3 text-sm odd:bg-surface even:bg-surface-muted"
                >
                  {doneButton(t)}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{t.name}</div>
                    <div className="flex flex-wrap gap-x-3 text-ink-soft">
                      {t.transaction ? <span>Deal: {dealLink(t)}</span> : null}
                      {t.contact ? <span>Person: {personLink(t)}</span> : null}
                      {everyone && t.assignee ? (
                        <span>Assigned to {assigneeName(t)}</span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      {t.due_on ? (
                        <DueChip date={t.due_on} zone={zone} />
                      ) : null}
                      {notNeeded(t)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-card border border-border bg-surface md:block">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-surface-muted text-left">
                  <tr>
                    <th scope="col" className="w-8 px-3 py-2">
                      <span className="sr-only">Done</span>
                    </th>
                    {shown.map((c) => {
                      const active = sort?.key === c.key;
                      const next: SortDir =
                        active && sort?.dir === "asc" ? "desc" : "asc";
                      return (
                        <SortTh
                          key={c.key}
                          label={c.label}
                          on={active}
                          dir={sort?.dir ?? "asc"}
                          href={href({ sort: c.key, dir: next })}
                        />
                      );
                    })}
                    <th scope="col" className="px-3 py-2">
                      <span className="sr-only">Not needed</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((t) => (
                    <tr
                      key={t.id}
                      className="border-t border-border align-top odd:bg-surface even:bg-surface-muted hover:bg-app-tint"
                    >
                      <td className="px-3 py-2">{doneButton(t)}</td>
                      {shown.map((c) => (
                        <td
                          key={c.key}
                          className={`px-3 py-2 ${c.key === "task" || c.key === "deal" ? "max-w-72" : "whitespace-nowrap"}`}
                        >
                          {cell(t, c.key)}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right">{notNeeded(t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
    </div>
  );
}
