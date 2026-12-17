import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { accountZone } from "@/lib/services/account-zone";
import { todayIn } from "@/lib/due";
import { fullName } from "@/lib/format";
import { keyDates } from "@/lib/key-dates";
import {
  CAL_VIEWS,
  calRange,
  calShift,
  calTitle,
  daysBetween,
  type CalView,
} from "@/lib/calendar";

export const metadata = { title: "Calendar" };

type Item = {
  date: string;
  kind: "task" | "date";
  label: string;
  sub: string;
  href: string;
};

const VIEW_LABEL: Record<CalView, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  agenda: "Agenda",
};
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CLOSED = ["closed", "lost", "expired"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const pill =
  "rounded-control border px-3 py-1 text-sm font-medium whitespace-nowrap";
const on = "border-link bg-link-wash text-ink";
const off = "border-border bg-surface text-ink-soft hover:text-ink";

/**
 * P28: one calendar for open tasks (on people and deals) and every key date
 * on open deals, including the account's own date fields. Day, week, month
 * and agenda. On phones the month and week show as a list of days.
 */
export default async function CalendarPage({
  searchParams,
}: PageProps<"/pulse/calendar">) {
  const sp = await searchParams;
  const view: CalView = CAL_VIEWS.includes(sp.view as CalView)
    ? (sp.view as CalView)
    : "month";
  const everyone = sp.who === "all";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const zone = await accountZone(supabase, accountIds[0] ?? "");
  const today = todayIn(zone);
  const anchor = typeof sp.d === "string" && ISO.test(sp.d) ? sp.d : today;
  const { start, end } = calRange(view, anchor);
  const me = (await supabase.auth.getUser()).data.user?.id;

  const link = (extra: Record<string, string>) => {
    const p = new URLSearchParams({
      view,
      d: anchor,
      ...(everyone ? { who: "all" } : {}),
      ...extra,
    });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/pulse/calendar?${p.toString()}`;
  };

  let taskQuery = supabase
    .from("tasks")
    .select(
      "id, name, due_on, transaction:transactions(id, address_line1, city), contact:contacts(id, first_name, last_name)",
    )
    .in("account_id", accountIds)
    .in("status", ["to_do", "waiting"])
    .gte("due_on", start)
    .lte("due_on", end)
    .order("due_on")
    .limit(2000);
  if (!everyone && me) taskQuery = taskQuery.eq("assignee_user_id", me);

  const [{ data: tasks }, { data: deals }, { data: dateFields }] =
    await Promise.all([
      taskQuery.returns<
        {
          id: string;
          name: string;
          due_on: string;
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
        }[]
      >(),
      supabase
        .from("transactions")
        .select("*")
        .in("account_id", accountIds)
        .not("status", "in", `(${CLOSED.join(",")})`)
        .limit(2000),
      supabase
        .from("custom_fields")
        .select("field_key, label")
        .in("account_id", accountIds)
        .eq("applies_to", "transaction")
        .in("field_type", ["date", "datetime"]),
    ]);

  const items: Item[] = [];
  for (const t of tasks ?? []) {
    const where = t.transaction
      ? (t.transaction.address_line1 ?? "Deal")
      : fullName(t.contact);
    items.push({
      date: t.due_on,
      kind: "task",
      label: t.name,
      sub: where,
      href: t.transaction
        ? `/trakkt/${t.transaction.id}`
        : t.contact
          ? `/pulse/${t.contact.id}`
          : "/trakkt/tasks",
    });
  }
  for (const d of (deals ?? []) as Record<string, unknown>[]) {
    const custom = (d.custom ?? {}) as Record<string, unknown>;
    for (const k of keyDates(d, custom, dateFields ?? [])) {
      if (k.date < start || k.date > end) continue;
      items.push({
        date: k.date,
        kind: "date",
        label: k.label,
        sub: String(d.address_line1 ?? "Deal"),
        href: `/trakkt/${String(d.id)}`,
      });
    }
  }
  const byDay = new Map<string, Item[]>();
  for (const it of items) {
    const list = byDay.get(it.date) ?? [];
    list.push(it);
    byDay.set(it.date, list);
  }
  const days = daysBetween(start, end);
  const month = anchor.slice(0, 7);
  const grid = view === "month" || view === "week";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Calendar</h1>
          <p className="text-sm text-ink-soft">
            {calTitle(view, anchor)} · {items.length}{" "}
            {items.length === 1 ? "item" : "items"}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href={link({ d: calShift(view, anchor, -1) })}
            className={`${pill} ${off}`}
            aria-label="Earlier"
          >
            Back
          </Link>
          <Link href={link({ d: today })} className={`${pill} ${off}`}>
            Today
          </Link>
          <Link
            href={link({ d: calShift(view, anchor, 1) })}
            className={`${pill} ${off}`}
            aria-label="Later"
          >
            Next
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="group" aria-label="View">
          {CAL_VIEWS.map((v) => (
            <Link
              key={v}
              href={link({ view: v })}
              aria-current={v === view ? "page" : undefined}
              className={`${pill} ${v === view ? on : off}`}
            >
              {VIEW_LABEL[v]}
            </Link>
          ))}
        </div>
        <div className="flex gap-1 sm:ml-auto" role="group" aria-label="Tasks">
          <Link
            href={link({ who: "" })}
            aria-current={!everyone ? "true" : undefined}
            className={`${pill} ${!everyone ? on : off}`}
          >
            My tasks
          </Link>
          <Link
            href={link({ who: "all" })}
            aria-current={everyone ? "true" : undefined}
            className={`${pill} ${everyone ? on : off}`}
          >
            Everyone&apos;s
          </Link>
        </div>
      </div>

      <p className="flex flex-wrap gap-4 text-sm text-ink-soft">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-link" />
          Task
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-app-icon" />
          Deal date
        </span>
      </p>

      {grid ? (
        <div className="hidden overflow-hidden rounded-card border border-border bg-surface md:block">
          <div className="grid grid-cols-7 border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {WEEKDAYS.map((w) => (
              <div key={w} className="px-2 py-2">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const list = byDay.get(d) ?? [];
              const shown = view === "week" ? list : list.slice(0, 3);
              const faded = view === "month" && d.slice(0, 7) !== month;
              return (
                <div
                  key={d}
                  className={`min-h-28 min-w-0 border-b border-r border-border p-1.5 ${faded ? "bg-surface-muted/60" : ""}`}
                >
                  <Link
                    href={link({ view: "day", d })}
                    className={`mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                      d === today
                        ? "bg-primary text-primary-ink"
                        : faded
                          ? "text-ink-soft"
                          : "text-ink"
                    }`}
                  >
                    {Number(d.slice(8))}
                  </Link>
                  <ul className="space-y-1">
                    {shown.map((it, i) => (
                      <li key={i}>
                        <ItemChip it={it} />
                      </li>
                    ))}
                  </ul>
                  {list.length > shown.length ? (
                    <Link
                      href={link({ view: "day", d })}
                      className="mt-1 block text-xs font-semibold text-link hover:text-link-hover"
                    >
                      {list.length - shown.length} more
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className={grid ? "md:hidden" : ""}>
        <DayList
          days={days.filter(
            (d) => view === "day" || (byDay.get(d)?.length ?? 0) > 0,
          )}
          byDay={byDay}
          today={today}
        />
      </div>
    </div>
  );
}

function ItemChip({ it }: { it: Item }) {
  return (
    <Link
      href={it.href}
      title={`${it.label} · ${it.sub}`}
      className={`block truncate rounded px-1.5 py-0.5 text-xs font-medium ${
        it.kind === "task"
          ? "bg-link-wash text-ink"
          : "bg-app-tint text-app-ink"
      }`}
    >
      {it.label}
    </Link>
  );
}

function DayList({
  days,
  byDay,
  today,
}: {
  days: string[];
  byDay: Map<string, Item[]>;
  today: string;
}) {
  if (!days.length)
    return (
      <p className="rounded-card border border-border bg-surface p-4 text-sm text-ink-soft">
        Nothing on the calendar here.
      </p>
    );
  return (
    <ol className="space-y-3">
      {days.map((d) => {
        const list = byDay.get(d) ?? [];
        return (
          <li
            key={d}
            className="rounded-card border border-border bg-surface p-3"
          >
            <h2 className="mb-2 text-sm font-semibold">
              {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
                timeZone: "UTC",
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
              {d === today ? (
                <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-ink">
                  Today
                </span>
              ) : null}
            </h2>
            {list.length ? (
              <ul className="divide-y divide-border">
                {list.map((it, i) => (
                  <li key={i}>
                    <Link
                      href={it.href}
                      className="flex items-start gap-2 py-2 text-sm hover:text-link"
                    >
                      <span
                        aria-hidden
                        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${it.kind === "task" ? "bg-link" : "bg-app-icon"}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium [overflow-wrap:anywhere]">
                          {it.label}
                        </span>
                        <span className="block text-ink-soft [overflow-wrap:anywhere]">
                          {it.sub}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">Nothing this day.</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
