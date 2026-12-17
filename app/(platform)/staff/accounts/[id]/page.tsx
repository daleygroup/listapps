import Link from "next/link";
import { Suspense } from "react";
import {
  AccountDetailsForm,
  PersonRowForms,
} from "@/components/staff/account-forms";
import { getAccountDetail } from "@/lib/services/platform-admin";
import { staffConsole } from "@/lib/services/staff-console";

export const metadata = { title: "Account" };

const TYPE_LABEL: Record<string, string> = {
  platform: "Platform",
  corporate: "Corporate",
  organization: "Organization",
  brokerage: "Brokerage",
  team: "Team",
  individual: "Individual",
};

const CREATED = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/Chicago",
});

/** AD-2: one account. Edit details, see where it sits, manage its people. */
export default function StaffAccountPage(
  props: PageProps<"/staff/accounts/[id]">,
) {
  return (
    <Suspense fallback={<p className="text-ink-muted">Loading...</p>}>
      <Detail params={props.params} />
    </Suspense>
  );
}

async function Detail({
  params,
}: {
  params: PageProps<"/staff/accounts/[id]">["params"];
}) {
  const who = await staffConsole();
  if (!who.ok) return <p className="text-ink-muted">{who.message}</p>;
  const { id } = await params;
  const found = await getAccountDetail(who.sql, id);
  if (!found)
    return (
      <p className="text-ink-muted">
        That account was not found.{" "}
        <Link href="/staff/accounts" className="font-semibold text-link">
          Back to accounts
        </Link>
      </p>
    );
  const { account: a, people } = found;
  const parent = a.above.at(-1);

  return (
    <main className="flex flex-col gap-section">
      <div>
        <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
          <Link href="/staff/accounts" className="font-semibold text-link">
            Accounts
          </Link>
          {a.above.map((p) => (
            <span key={p.id}>
              {" / "}
              <Link
                href={`/staff/accounts/${p.id}`}
                className="font-semibold text-link"
              >
                {p.name}
              </Link>
            </span>
          ))}
        </nav>
        <h1 className="text-2xl font-extrabold tracking-tight">{a.name}</h1>
        <p className="text-sm text-ink-muted">
          {TYPE_LABEL[a.accountType] ?? a.accountType}
          {parent ? ` under ${parent.name}` : ", nothing above it"} · created{" "}
          {CREATED.format(a.createdAt)}
        </p>
      </div>

      <section
        aria-labelledby="details-h"
        className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
      >
        <h2 id="details-h" className="text-lg font-bold">
          Account details
        </h2>
        <AccountDetailsForm
          canEdit={who.canEdit}
          account={{
            id: a.id,
            name: a.name,
            timezone: a.timezone,
            status: a.status,
            phone: a.phone,
            email: a.email,
            websiteUrl: a.websiteUrl,
          }}
        />
        <div className="rounded-control bg-surface-muted p-3 text-sm text-ink-soft">
          <p>
            <span className="font-semibold">Type:</span>{" "}
            {TYPE_LABEL[a.accountType] ?? a.accountType}.{" "}
            <span className="font-semibold">Sits under:</span>{" "}
            {parent ? parent.name : "nothing (independent)"}.
          </p>
          <p className="pt-1">
            Moving an account under another one, making it independent, or
            changing its type moves everything in it. That comes with proposal
            012, which shows a preview before it saves.
          </p>
        </div>
      </section>

      {a.below.length > 0 && (
        <section aria-labelledby="below-h" className="flex flex-col gap-2">
          <h2 id="below-h" className="text-lg font-bold">
            Accounts under it
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
            {a.below.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/staff/accounts/${b.id}`}
                  className="flex items-center justify-between gap-3 p-3 hover:bg-surface-muted"
                >
                  <span className="font-semibold">{b.name}</span>
                  <span className="text-sm text-ink-muted">
                    {TYPE_LABEL[b.accountType] ?? b.accountType} · {b.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="people-h" className="flex flex-col gap-2">
        <h2 id="people-h" className="text-lg font-bold">
          People ({people.length})
        </h2>
        {people.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Nobody is on this account yet. Add someone from{" "}
            <Link href="/staff#people" className="font-semibold text-link">
              Add a person
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
            {people.map((p) => (
              <li key={p.membershipId}>
                <PersonRowForms
                  person={p}
                  canEdit={who.canEdit}
                  isMe={p.userId === who.userId}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
