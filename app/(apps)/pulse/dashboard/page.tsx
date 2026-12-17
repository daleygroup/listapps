import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { accountZone } from "@/lib/services/account-zone";
import { todayIn } from "@/lib/due";
import { plusDays } from "@/lib/calendar";
import { address, fullName, shortDate } from "@/lib/format";
import {
  countIn,
  delta,
  hoursText,
  periods,
  speedToAction,
} from "@/lib/pulse-kpis";

export const metadata = { title: "Pulse dashboard" };

const TOUCHES = ["call", "text", "email", "meeting"];
const CLOSED = ["closed", "lost", "expired"];

function Stat({
  label,
  value,
  sub,
  change,
  href,
}: {
  label: string;
  value: string;
  sub?: string;
  change?: { dir: "up" | "down" | "same"; text: string };
  href?: string;
}) {
  const body = (
    <>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {label}
      </div>
      <div className="mt-1 text-3xl font-semibold tabular-nums">{value}</div>
      {change ? (
        <div className="mt-1 flex items-center gap-1 text-sm text-ink-soft">
          <span aria-hidden className="font-semibold text-ink">
            {change.dir === "up" ? "▲" : change.dir === "down" ? "▼" : "="}
          </span>
          {change.text}
        </div>
      ) : null}
      {sub ? <div className="mt-1 text-sm text-ink-soft">{sub}</div> : null}
    </>
  );
  const box = "block rounded-card border border-border bg-surface p-4";
  return href ? (
    <Link href={href} className={`${box} hover:border-link`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/**
 * P29: the Pulse dashboard. New people, contact attempts and speed to
 * action over the last 30 days (with the 30 days before for comparison),
 * and deal appointments and closings in the next 30 days. Team-wide.
 */
export default async function PulseDashboard() {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const zone = await accountZone(supabase, accountIds[0] ?? "");
  const today = todayIn(zone);
  const { now, before } = periods(today);
  const ahead = plusDays(today, 29);

  const [{ data: people }, { data: touches }, { data: deals }] =
    await Promise.all([
      supabase
        .from("contacts")
        .select("id, created_at, acquisition_class")
        .in("account_id", accountIds)
        .gte("created_at", before.start)
        .limit(10000),
      supabase
        .from("activities")
        .select("contact_id, occurred_at")
        .in("account_id", accountIds)
        .in("kind", TOUCHES)
        .not("contact_id", "is", null)
        .gte("occurred_at", before.start)
        .limit(20000),
      supabase
        .from("transactions")
        .select(
          "id, address_line1, city, appointment_date, forecast_close_date, transaction_contacts(is_primary, contact:contacts(first_name, last_name))",
        )
        .in("account_id", accountIds)
        .not("status", "in", `(${CLOSED.join(",")})`)
        .or(
          `and(appointment_date.gte.${today},appointment_date.lte.${ahead}),and(forecast_close_date.gte.${today},forecast_close_date.lte.${ahead})`,
        )
        .limit(2000)
        .returns<
          {
            id: string;
            address_line1: string | null;
            city: string | null;
            appointment_date: string | null;
            forecast_close_date: string | null;
            transaction_contacts: {
              is_primary: boolean;
              contact: {
                first_name: string | null;
                last_name: string | null;
              } | null;
            }[];
          }[]
        >(),
    ]);

  // Imported people (Sisu, Follow Up Boss, a spreadsheet) are not new leads.
  const fresh = (people ?? []).filter(
    (p) => p.acquisition_class !== "agent_imported",
  );
  const imported = countIn(
    (people ?? [])
      .filter((p) => p.acquisition_class === "agent_imported")
      .map((p) => p.created_at),
    now.start,
    now.end,
  );
  const created = fresh.map((p) => p.created_at);
  const newNow = countIn(created, now.start, now.end);
  const newBefore = countIn(created, before.start, before.end);
  const touchDates = (touches ?? []).map((t) => t.occurred_at);
  const touchNow = countIn(touchDates, now.start, now.end);
  const touchBefore = countIn(touchDates, before.start, before.end);
  const recent = fresh.filter((p) => p.created_at.slice(0, 10) >= now.start);
  const speed = speedToAction(
    recent,
    (touches ?? []) as { contact_id: string; occurred_at: string }[],
  );
  const inNext = (d: string | null) => !!d && d >= today && d <= ahead;
  const appts = (deals ?? [])
    .filter((d) => inNext(d.appointment_date))
    .sort((a, b) => a.appointment_date!.localeCompare(b.appointment_date!));
  const closings = (deals ?? [])
    .filter((d) => inNext(d.forecast_close_date))
    .sort((a, b) =>
      a.forecast_close_date!.localeCompare(b.forecast_close_date!),
    );
  const client = (d: (typeof closings)[number]) =>
    fullName(
      (
        d.transaction_contacts.find((c) => c.is_primary) ??
        d.transaction_contacts[0]
      )?.contact,
    ) || "Unnamed client";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-ink-soft">
          Your team, last 30 days and next 30 days.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          label="New people"
          value={String(newNow)}
          change={delta(newNow, newBefore)}
          sub={
            imported
              ? `Leaves out ${imported} imported in this time`
              : undefined
          }
          href="/pulse"
        />
        <Stat
          label="Contact attempts"
          value={String(touchNow)}
          change={delta(touchNow, touchBefore)}
          sub="Calls, texts, emails and meetings logged"
        />
        <Stat
          label="Speed to action"
          value={hoursText(speed.hours)}
          sub={
            recent.length
              ? `Middle wait to first touch for ${recent.length} new ${recent.length === 1 ? "person" : "people"}${speed.untouched ? `; ${speed.untouched} not touched yet` : ""}`
              : "No new people in the last 30 days"
          }
        />
        <Stat
          label="Appointments next 30 days"
          value={String(appts.length)}
          sub="From deal appointment dates"
          href="/pulse/calendar?view=agenda&who=all"
        />
        <Stat
          label="Deals closing next 30 days"
          value={String(closings.length)}
          href="/trakkt?view=pending"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {[
          {
            title: "Appointments coming up",
            rows: appts,
            date: (d: (typeof appts)[number]) => d.appointment_date,
          },
          {
            title: "Closings coming up",
            rows: closings,
            date: (d: (typeof appts)[number]) => d.forecast_close_date,
          },
        ].map((box) => (
          <section
            key={box.title}
            className="rounded-card border border-border bg-surface p-4"
          >
            <h2 className="mb-2 font-semibold">{box.title}</h2>
            {box.rows.length ? (
              <ul className="divide-y divide-border">
                {box.rows.slice(0, 10).map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/trakkt/${d.id}`}
                      className="flex items-start gap-3 py-2 text-sm hover:text-link"
                    >
                      <span className="w-20 shrink-0 font-semibold tabular-nums">
                        {shortDate(box.date(d))}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium [overflow-wrap:anywhere]">
                          {client(d)}
                        </span>
                        <span className="block text-ink-soft [overflow-wrap:anywhere]">
                          {address(d)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                Nothing in the next 30 days.
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
