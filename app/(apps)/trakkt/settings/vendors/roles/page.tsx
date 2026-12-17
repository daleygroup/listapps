import { requireSupabase } from "@/lib/auth/supabase-server";
import { myAccountIds } from "@/lib/services/my-accounts";
import { AdminTabs, Banner } from "@/components/apps/vendor-tabs";
import { Btn } from "@/components/apps/ui";
import {
  addRole,
  renameRole,
  setRoleArchived,
} from "@/lib/services/vendor-office-actions";

export const metadata = { title: "Vendor roles" };

type Role = {
  id: string;
  vendor_kind: string;
  name: string;
  sort_order: number;
  archived: boolean;
};

const box =
  "min-w-0 rounded-control border border-border bg-surface px-2 py-1.5 text-sm outline-none focus:border-primary";

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await requireSupabase();
  const accountIds = await myAccountIds(supabase);
  const { data } = await supabase
    .from("vendor_roles")
    .select("id, vendor_kind, name, sort_order, archived")
    .in("account_id", accountIds)
    .order("vendor_kind")
    .order("sort_order")
    .returns<Role[]>();
  const groups = new Map<string, Role[]>();
  for (const r of data ?? [])
    groups.set(r.vendor_kind, [...(groups.get(r.vendor_kind) ?? []), r]);
  const kinds = [...groups.keys()];

  return (
    <div className="space-y-5">
      <AdminTabs current="/trakkt/settings/vendors/roles" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Vendor roles</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          The roles people play for each type of vendor. They show as
          suggestions when you add a person to an office. Rename, add or archive
          any of them.
        </p>
      </div>
      <Banner error={sp.error} ok={sp.saved ? "Saved." : null} />

      <form
        action={addRole}
        className="flex flex-wrap items-end gap-2 rounded-card border border-border bg-surface p-4"
      >
        <label className="block text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Vendor type
          </span>
          <input
            name="vendor_kind"
            list="role-kinds"
            required
            placeholder="e.g. Lender"
            className={box}
          />
          <datalist id="role-kinds">
            {kinds.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        </label>
        <label className="block min-w-0 flex-1 text-sm">
          <span className="mb-1 block text-xs font-medium text-ink-muted">
            Role
          </span>
          <input
            name="name"
            required
            placeholder="e.g. Loan assistant"
            className={`${box} w-full`}
          />
        </label>
        <Btn>Add role</Btn>
      </form>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...groups.entries()].map(([kind, roles]) => (
          <section
            key={kind}
            className="rounded-card border border-border bg-surface"
          >
            <h2 className="border-b border-border bg-surface-muted px-4 py-2 text-xs font-medium uppercase tracking-wide text-ink-muted">
              {kind}
            </h2>
            <ul className="divide-y divide-border">
              {roles.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center gap-2 px-4 py-2 text-sm"
                >
                  <form
                    action={renameRole}
                    className="flex min-w-0 flex-1 gap-2"
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      name="name"
                      defaultValue={r.name}
                      aria-label={`Rename ${r.name}`}
                      className={`${box} w-full ${r.archived ? "text-ink-faint line-through" : ""}`}
                    />
                    <button className="text-xs text-link hover:text-link-hover">
                      Save
                    </button>
                  </form>
                  <form action={setRoleArchived}>
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      type="hidden"
                      name="archived"
                      value={r.archived ? "false" : "true"}
                    />
                    <button className="text-xs text-ink-muted hover:text-ink">
                      {r.archived ? "Restore" : "Archive"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
