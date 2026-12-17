import { SubTabs } from "@/components/apps/sub-tabs";

/** The Admin strip shared by the deal setup and vendor pages. */
export function AdminTabs({
  current,
  counts = {},
}: {
  current: string;
  counts?: { vendors?: number; offices?: number };
}) {
  return (
    <SubTabs
      current={current}
      tabs={[
        { href: "/trakkt/settings", label: "Deal forms" },
        { href: "/trakkt/settings?tab=fields", label: "Custom fields" },
        { href: "/trakkt/settings/stages", label: "Stages" },
        { href: "/trakkt/settings/tasks", label: "Task lists" },
        { href: "/trakkt/settings/lists", label: "Lists" },
        { href: "/trakkt/settings/documents", label: "Documents" },
        { href: "/trakkt/settings/tags", label: "Tags" },
        { href: "/trakkt/settings/commissions", label: "Commissions" },
        {
          href: "/trakkt/settings/vendors/offices",
          label: "Vendor offices",
          count: counts.offices,
        },
        {
          href: "/trakkt/settings/vendors",
          label: "Vendor people",
          count: counts.vendors,
        },
        { href: "/trakkt/settings/vendors/roles", label: "Vendor roles" },
        { href: "/trakkt/settings/income", label: "Income" },
      ]}
    />
  );
}

export function Banner({
  error,
  ok,
}: {
  error?: string | null;
  ok?: string | null;
}) {
  if (error)
    return (
      <p
        role="alert"
        className="rounded-card border border-danger/40 bg-danger/10 px-4 py-2 text-sm text-danger"
      >
        {error}
      </p>
    );
  if (ok)
    return (
      <p className="rounded-card border border-border bg-surface-muted px-4 py-2 text-sm">
        {ok}
      </p>
    );
  return null;
}
