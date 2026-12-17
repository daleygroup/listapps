import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn, In } from "@/components/apps/ui";
import { describeLine, parseLines } from "@/lib/commission-template";
import {
  addCommissionTemplate,
  addTemplateLine,
  moveTemplateLine,
  removeCommissionTemplate,
  removeTemplateLine,
  renameCommissionTemplate,
} from "@/lib/services/commission-template-actions";

export const metadata = { title: "Commissions" };

const small =
  "rounded-control border border-border px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink";
const field =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm";

const KIND_LABEL: Record<string, string> = {
  agent: "Agent",
  team: "Team keeps",
  brokerage: "Brokerage",
  royalty: "Royalty",
  referral: "Referral",
  tc: "TC",
  other: "Other",
};

/** T13: the account's own commission templates. */
export default async function CommissionSettings({
  searchParams,
}: PageProps<"/trakkt/settings/commissions">) {
  const sp = await searchParams;
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: templates } = await supabase
    .from("commission_templates")
    .select("id, name, lines")
    .in("account_id", accountIds)
    .order("name");

  return (
    <div className="space-y-6">
      <AdminTabs current="/trakkt/settings/commissions" />
      <Banner error={error} />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Commission templates
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Your usual splits. On a deal, pick a template and its lines are added
          and worked out from the deal&apos;s GCI, in the order shown here.
          &quot;What&apos;s left&quot; means after the lines above it.
        </p>
      </div>

      <form
        action={addCommissionTemplate}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
      >
        <In label="New template" name="name" required />
        <Btn>Add</Btn>
      </form>

      {(templates ?? []).map((t) => {
        const lines = parseLines(t.lines);
        return (
          <section
            key={t.id}
            className="space-y-3 rounded-card border border-border bg-surface p-4"
          >
            {edit === t.id ? (
              <form
                action={renameCommissionTemplate}
                className="flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="id" value={t.id} />
                <div className="min-w-0 flex-1">
                  <In label="Name" name="name" defaultValue={t.name} required />
                </div>
                <Btn>Save</Btn>
                <Link href="/trakkt/settings/commissions" className={small}>
                  Cancel
                </Link>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">
                  {t.name}
                </h2>
                <Link
                  href={`/trakkt/settings/commissions?edit=${t.id}`}
                  className={small}
                >
                  Rename
                </Link>
                <form action={removeCommissionTemplate}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className={`${small} text-danger`}>Remove</button>
                </form>
              </div>
            )}

            {lines.length ? (
              <ol className="divide-y divide-border rounded-control border border-border">
                {lines.map((l, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
                  >
                    <span className="w-6 text-ink-soft">{i + 1}.</span>
                    <span className="font-medium">
                      {KIND_LABEL[l.payee_kind] ?? l.payee_kind}
                    </span>
                    <span className="min-w-0 flex-1 text-ink-soft [overflow-wrap:anywhere]">
                      {l.payee_name ?? ""}
                    </span>
                    <span>{describeLine(l)}</span>
                    <span className="flex gap-1">
                      {(["up", "down"] as const).map((dir) => (
                        <form key={dir} action={moveTemplateLine}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="at" value={i} />
                          <input type="hidden" name="dir" value={dir} />
                          <button
                            className={small}
                            disabled={
                              dir === "up" ? i === 0 : i === lines.length - 1
                            }
                            aria-label={`Move line ${i + 1} ${dir}`}
                          >
                            {dir === "up" ? "Up" : "Down"}
                          </button>
                        </form>
                      ))}
                      <form action={removeTemplateLine}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="at" value={i} />
                        <button className={`${small} text-danger`}>
                          Remove
                        </button>
                      </form>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-soft">
                No lines yet. Add who is paid below.
              </p>
            )}

            <form
              action={addTemplateLine}
              className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_7rem_10rem_auto] sm:items-end"
            >
              <input type="hidden" name="id" value={t.id} />
              <label className="text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">
                  Paid to
                </span>
                <select name="payee_kind" className={field}>
                  {Object.entries(KIND_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">
                  Name (optional)
                </span>
                <input name="payee_name" className={field} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">
                  Number
                </span>
                <input
                  name="value"
                  inputMode="decimal"
                  required
                  className={field}
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-xs font-medium text-ink-soft">
                  Means
                </span>
                <select name="how" className={field}>
                  <option value="gci">% of GCI</option>
                  <option value="left">% of what&apos;s left</option>
                  <option value="amount">$ flat amount</option>
                </select>
              </label>
              <Btn kind="ghost">Add line</Btn>
            </form>
          </section>
        );
      })}
    </div>
  );
}
