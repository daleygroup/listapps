import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { createContact } from "@/lib/services/crm-actions";
import { Btn, CONTACT_STAGES, In, Pick } from "@/components/apps/ui";

export const metadata = { title: "New contact" };

export default async function NewContactPage() {
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data: sources } = await supabase
    .from("lead_sources")
    .select("id, name")
    .in("account_id", accountIds)
    .eq("archived", false)
    .order("name");
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/pulse" className="text-sm text-ink-muted hover:text-ink">
        &larr; Contacts
      </Link>
      <h1 className="text-2xl font-semibold">New contact</h1>
      <form
        action={createContact}
        className="space-y-4 rounded-card border border-border bg-surface p-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <In label="First name" name="first_name" />
          <In label="Last name" name="last_name" />
          <In label="Mobile phone" name="phone" type="tel" />
          <In label="Email" name="email" type="email" />
          <In label="Company" name="company" />
          <Pick
            label="Stage"
            name="stage"
            defaultValue="lead"
            options={CONTACT_STAGES}
          />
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
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Notes
          </span>
          <textarea
            name="notes"
            rows={3}
            className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <Btn>Save contact</Btn>
      </form>
    </div>
  );
}
