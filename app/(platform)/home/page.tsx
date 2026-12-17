import Link from "next/link";
import { Suspense } from "react";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { accountZone } from "@/lib/services/account-zone";
import { todayIn } from "@/lib/due";
import { firstName, greeting, hourIn, weekRange } from "@/lib/home";
import { APPS, type AppSlug } from "@/lib/apps/registry";
import { AppIcon } from "@/components/apps/app-icon";

export const metadata = { title: "Home" };

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Home after sign-in (UX-6, Launchpad.dc.html): today's numbers from the apps
 * that have real data, then every app. Reads as the signed-in person, so RLS
 * decides what counts.
 */
export default function HomePage() {
  return (
    <Suspense
      fallback={
        <p className="px-gutter py-section text-sm text-ink-muted">
          Loading...
        </p>
      }
    >
      <Home />
    </Suspense>
  );
}

async function Home() {
  const supabase = await requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const accountIds = await myAccountIds(supabase);
  const zone = await accountZone(supabase, accountIds[0] ?? "");
  const today = todayIn(zone);
  const week = weekRange(today);

  const count = (q: PromiseLike<{ count: number | null }>) =>
    Promise.resolve(q).then((r) => r.count ?? 0);

  const [me, dueToday, newContacts, closingsOpen, closingsDone] =
    await Promise.all([
      auth.user
        ? supabase
            .from("users")
            .select("full_name, email")
            .eq("id", auth.user.id)
            .maybeSingle<{ full_name: string | null; email: string | null }>()
            .then((r) => r.data)
        : null,
      count(
        supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .in("account_id", accountIds)
          .in("status", ["to_do", "waiting"])
          .eq("due_on", today),
      ),
      count(
        supabase
          .from("contacts")
          .select("id", { count: "exact", head: true })
          .in("account_id", accountIds)
          .gte("created_at", `${week.start}T00:00:00`)
          // Contacts moved over in the one-time Sisu import are not new.
          .is("external_ids->sisu_transaction", null),
      ),
      count(
        supabase
          .from("transactions")
          .select("id", { count: "exact", head: true })
          .in("account_id", accountIds)
          .eq("status", "pending")
          .gte("forecast_close_date", week.start)
          .lte("forecast_close_date", week.end),
      ),
      count(
        supabase
          .from("transactions")
          .select("id", { count: "exact", head: true })
          .in("account_id", accountIds)
          .eq("status", "closed")
          .gte("closed_date", week.start)
          .lte("closed_date", week.end),
      ),
    ]);

  const name = firstName(me?.full_name ?? null, me?.email ?? null);
  const closings = closingsOpen + closingsDone;
  const cards: {
    slug: AppSlug;
    title: string;
    num: number;
    label: string;
    href: string;
  }[] = [
    {
      slug: "trakkt",
      title: "Trakkt",
      num: dueToday,
      label: dueToday === 1 ? "task due today" : "tasks due today",
      href: "/trakkt/tasks?who=all",
    },
    {
      slug: "pulse",
      title: "Pulse",
      num: newContacts,
      label:
        newContacts === 1
          ? "contact added this week"
          : "contacts added this week",
      href: "/pulse",
    },
    {
      slug: "trakkt",
      title: "Closings",
      num: closings,
      label: closings === 1 ? "closing this week" : "closings this week",
      href: "/trakkt?view=pending",
    },
  ];

  return (
    <div data-app="home" className="flex flex-1 flex-col bg-surface-muted">
      <main className="mx-auto w-full max-w-6xl px-gutter py-section lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink-muted">
              {LONG_DATE.format(new Date(`${today}T12:00:00Z`))}
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {greeting(hourIn(zone))}
              {name ? `, ${name}` : ""}
            </h1>
          </div>
          <Link
            href="/trakkt/new"
            data-app="trakkt"
            className="inline-flex min-h-tap items-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
          >
            + New deal
          </Link>
        </div>

        <section aria-label="Today" className="mt-6 grid gap-3 sm:grid-cols-3">
          {cards.map((c) => (
            <Link
              key={c.title}
              href={c.href}
              data-app={c.slug}
              className="flex flex-col gap-1 rounded-card border border-border bg-surface p-4 hover:border-app-border hover:bg-app-tint"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-app-ink">
                <AppIcon slug={c.slug} size={24} />
                {c.title}
              </span>
              <span className="text-3xl font-extrabold tracking-tight">
                {c.num}
              </span>
              <span className="text-sm text-ink-muted">{c.label}</span>
            </Link>
          ))}
        </section>

        <section aria-labelledby="apps-h" className="mt-8">
          <h2 id="apps-h" className="text-lg font-bold">
            Your apps
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {APPS.map((a) => {
              const body = (
                <>
                  <AppIcon slug={a.slug} size={44} className="rounded-card" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{a.name}</span>
                    <span className="line-clamp-2 block text-sm text-ink-muted">
                      {a.job}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs font-semibold ${a.built ? "text-app-ink" : "text-ink-muted"}`}
                  >
                    {a.built ? "Open" : "Coming soon"}
                  </span>
                </>
              );
              return (
                <li key={a.slug} data-app={a.slug}>
                  {a.built ? (
                    <Link
                      href={a.href}
                      className="flex h-full items-center gap-3 rounded-card border border-border bg-surface p-3 hover:border-app-border hover:bg-app-tint"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex h-full items-center gap-3 rounded-card border border-border bg-surface p-3 opacity-70">
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </div>
  );
}
