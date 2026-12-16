import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { fullName, STATUS_LABELS } from "@/lib/format";
import { createDeal } from "@/lib/services/crm-actions";
import { Btn, In, Pick, SIDE_OPTIONS } from "@/components/apps/ui";

export const metadata = { title: "New deal" };

export default async function NewDealPage({
  searchParams,
}: PageProps<"/trakkt/new">) {
  const sp = await searchParams;
  const preset = typeof sp.contact === "string" ? sp.contact : "";
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const [{ data: contacts }, { data: sources }] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, first_name, last_name")
      .in("account_id", accountIds)
      .eq("status", "active")
      .order("last_name", { nullsFirst: false })
      .limit(2000),
    supabase
      .from("lead_sources")
      .select("id, name")
      .in("account_id", accountIds)
      .eq("archived", false)
      .order("name"),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/trakkt" className="text-sm text-ink-muted hover:text-ink">
        &larr; Deals
      </Link>
      <h1 className="text-2xl font-semibold">New deal</h1>
      <form action={createDeal} className="space-y-5">
        <section className="space-y-4 rounded-card border border-border bg-surface p-4">
          <h2 className="font-semibold">Deal</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Pick
              label="Side"
              name="side"
              defaultValue="buyer"
              options={SIDE_OPTIONS}
            />
            <Pick
              label="Status"
              name="status"
              defaultValue="pipeline"
              options={Object.entries(STATUS_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <In label="Address" name="address_line1" />
            <In label="City" name="city" />
            <In label="State" name="state" defaultValue="AL" />
            <In label="Zip" name="postal_code" />
            <In label="List price" name="list_price" placeholder="$" />
            <In label="Sale price" name="sale_price" placeholder="$" />
            <In label="Expected close" name="forecast_close_date" type="date" />
            <Pick
              label="Lead source"
              name="lead_source_id"
              empty="None"
              options={(sources ?? []).map((s) => ({
                value: s.id,
                label: s.name,
              }))}
            />
          </div>
        </section>
        <section className="space-y-4 rounded-card border border-border bg-surface p-4">
          <h2 className="font-semibold">Client</h2>
          <Pick
            label="Existing contact"
            name="contact_id"
            defaultValue={preset}
            empty="New client (fill in below)"
            options={(contacts ?? []).map((c) => ({
              value: c.id,
              label: fullName(c) || "Unnamed",
            }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <In label="First name" name="client_first" />
            <In label="Last name" name="client_last" />
            <In label="Mobile phone" name="client_phone" type="tel" />
            <In label="Email" name="client_email" type="email" />
          </div>
        </section>
        <Btn>Create deal</Btn>
      </form>
    </div>
  );
}
