import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { incomeSettingsFor } from "@/lib/services/income-settings";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn } from "@/components/apps/ui";
import { saveIncomeSettings } from "@/lib/services/income-actions";

export const metadata = { title: "Income settings" };

const box =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary";

export default async function IncomeSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: fields }, settings] = await Promise.all([
    supabase
      .from("custom_fields")
      .select("field_key, label, field_type")
      .in("account_id", accountIds)
      .in("field_type", ["percent", "number"])
      .order("label")
      .returns<{ field_key: string; label: string; field_type: string }[]>(),
    incomeSettingsFor(supabase, accountIds),
  ]);
  const current = [...settings.values()].find(Boolean) ?? null;
  const opts = [
    ...new Map((fields ?? []).map((f) => [f.field_key, f])).values(),
  ];

  return (
    <div className="space-y-5">
      <AdminTabs current="/trakkt/settings/income" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Income settings
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          Used by Reporting &gt; Pending income when a deal has no GCI typed in.
          Listing income is the price times the listing percent minus the buyer
          agent percent. Buyer income is the price times the buyer agent
          percent, or the default below.
        </p>
      </div>
      <Banner error={sp.error} ok={sp.saved ? "Saved." : null} />
      <form
        action={saveIncomeSettings}
        className="grid max-w-3xl gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3"
      >
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Default buyer percent
          </span>
          <input
            name="default_buyer_percent"
            inputMode="decimal"
            defaultValue={
              current?.default_buyer_percent != null
                ? String(Number(current.default_buyer_percent))
                : ""
            }
            placeholder="e.g. 2.75"
            className={box}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Field with the listing percent
          </span>
          <select
            name="listing_percent_field"
            defaultValue={current?.listing_percent_field ?? ""}
            className={box}
          >
            <option value="">None</option>
            {opts.map((f) => (
              <option key={f.field_key} value={f.field_key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Field with the buyer agent percent
          </span>
          <select
            name="buyer_percent_field"
            defaultValue={current?.buyer_percent_field ?? ""}
            className={box}
          >
            <option value="">None</option>
            {opts.map((f) => (
              <option key={f.field_key} value={f.field_key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-3">
          <Btn>Save</Btn>
        </div>
      </form>
    </div>
  );
}
