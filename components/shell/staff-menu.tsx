import Link from "next/link";

/**
 * The staff-only menu in the header. Shown only to active ListApps staff;
 * every page behind it checks staff status again on its own.
 */
const ITEMS = [
  { href: "/staff#people", label: "People" },
  { href: "/staff#teams", label: "Brokerages and teams" },
  { href: "/staff#view-as", label: "View as a customer" },
];

export function StaffMenu() {
  return (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center rounded-control border border-border-strong px-2 text-sm sm:px-3 font-semibold text-ink-soft hover:bg-surface-muted">
        Staff
      </summary>
      <nav className="absolute right-0 z-20 mt-2 flex w-56 text-ink flex-col rounded-card border border-border bg-surface p-1 shadow-lg">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className="rounded-control px-3 py-2 text-sm hover:bg-surface-muted"
          >
            {i.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
