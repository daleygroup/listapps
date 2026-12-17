import Link from "next/link";

/**
 * Tabs for one page's views, under the app menu bar. The active tab is in the
 * app's ink with the app's underline. `current` is the active href.
 */
export function SubTabs({
  tabs,
  current,
}: {
  tabs: { href: string; label: string; count?: number }[];
  current: string;
}) {
  return (
    <div className="-mx-gutter -mt-section mb-4 flex gap-5 overflow-x-auto overflow-y-hidden border-b border-border bg-surface px-gutter lg:-mx-8 lg:px-8">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === current ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 py-3 text-sm font-medium ${
            t.href === current
              ? "border-app-icon text-app-ink"
              : "border-transparent text-ink-muted hover:text-ink"
          }`}
        >
          {t.label}
          {t.count !== undefined ? (
            <span className="ml-1 text-ink-muted">({t.count})</span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
