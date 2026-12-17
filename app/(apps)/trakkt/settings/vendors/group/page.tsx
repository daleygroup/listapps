import Link from "next/link";
import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn } from "@/components/apps/ui";
import { createOfficesFromGroups } from "@/lib/services/vendor-office-actions";
import { proposeOffices, type ImportedVendor } from "@/lib/vendor-offices";
import { VENDOR_CATEGORY_SUGGESTIONS } from "@/lib/vendors";

export const metadata = { title: "Suggested vendor offices" };

const box =
  "w-full min-w-0 rounded-control border border-border bg-surface px-2 py-1.5 text-sm outline-none focus:border-primary";

export default async function GroupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data } = await supabase
    .from("vendors")
    .select(
      "id, account_id, company_name, contact_name, phone, email, company_id",
    )
    .in("account_id", accountIds)
    .is("company_id", null)
    .eq("archived", false)
    .returns<ImportedVendor[]>();
  const groups = proposeOffices(data ?? []);

  return (
    <div className="space-y-5">
      <AdminTabs current="/trakkt/settings/vendors/offices" />
      <Link
        href="/trakkt/settings/vendors/offices"
        className="text-sm text-link hover:text-link-hover"
      >
        ← Vendor offices
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Suggested offices
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          People who share an office phone number or office name are grouped
          together. Check each office, fix the name or type, untick anyone who
          does not belong, then create the ticked offices. Nothing changes until
          you press the button, and nobody is deleted.
        </p>
      </div>
      <Banner error={sp.error} />

      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Everyone in your vendor list is already in an office.
        </p>
      ) : (
        <form action={createOfficesFromGroups} className="space-y-3">
          <input type="hidden" name="groups" value={groups.length} />
          <datalist id="group-kinds">
            {VENDOR_CATEGORY_SUGGESTIONS.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          {groups.map((g, i) => (
            <fieldset
              key={g.members.map((m) => m.id).join()}
              className="rounded-card border border-border bg-surface p-4"
            >
              <legend className="sr-only">Office {i + 1}</legend>
              <div className="grid items-end gap-3 sm:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    name={`g${i}_create`}
                    defaultChecked
                    className="h-4 w-4"
                  />
                  Create
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-xs text-ink-muted">
                    Office name
                  </span>
                  <input
                    name={`g${i}_name`}
                    defaultValue={g.name}
                    className={box}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-xs text-ink-muted">
                    Type
                  </span>
                  <input
                    name={`g${i}_kind`}
                    list="group-kinds"
                    defaultValue={g.kind}
                    placeholder="Pick a type"
                    className={box}
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-xs text-ink-muted">
                    Office phone
                  </span>
                  <input
                    name={`g${i}_phone`}
                    defaultValue={g.office_phone ?? ""}
                    className={box}
                  />
                </label>
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {g.members.map((m) => (
                  <li key={m.id}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name={`g${i}_m`}
                        value={m.id}
                        defaultChecked
                        className="h-4 w-4"
                      />
                      <span>
                        {m.contact_name?.replace(/\s+/g, " ") || "(no name)"}
                        <span className="text-ink-muted">
                          {" "}
                          ({m.company_name?.replace(/\s+/g, " ")})
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {g.possibleDuplicates.length ? (
                <p className="mt-2 text-xs text-warning">
                  Listed more than once: {g.possibleDuplicates.join(", ")}. You
                  can archive the extra copy afterwards under Vendor people.
                </p>
              ) : null}
            </fieldset>
          ))}
          <div className="sticky bottom-0 -mx-gutter border-t border-border bg-canvas/95 px-gutter py-3 lg:-mx-8 lg:px-8">
            <Btn>Create the ticked offices</Btn>
          </div>
        </form>
      )}
    </div>
  );
}
