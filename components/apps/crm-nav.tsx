"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Tier 1 module bar for Pulse and Trakkt (DaleyOS design spec section 02):
 * dark bar, modules never move, active item filled. Only modules that work
 * today are listed; Inbox and Calendar join when they are built.
 */
const MODULES = [
  { href: "/pulse", label: "People" },
  { href: "/trakkt/tasks", label: "Tasks" },
  { href: "/trakkt", label: "Deals" },
  { href: "/trakkt/dashboard", label: "Reporting" },
  { href: "/trakkt/settings", label: "Admin" },
];

export function CrmNav() {
  const path = usePathname();
  const active = (href: string) =>
    href === "/trakkt"
      ? path === "/trakkt" ||
        /^\/trakkt\/(?!tasks|dashboard|settings)/.test(path)
      : path.startsWith(href);
  return (
    <nav className="flex gap-1 overflow-x-auto bg-nav px-gutter pb-2">
      {MODULES.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          className={`whitespace-nowrap rounded-control px-3 py-1.5 text-sm ${
            active(m.href)
              ? "bg-nav-active font-medium text-nav-ink"
              : "text-nav-ink/75 hover:bg-nav-active hover:text-nav-ink"
          }`}
        >
          {m.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * Tier 2 strip: white, tabs for the active module's views, active tab
 * underlined in link blue. `tabs` are full hrefs; `current` is the active one.
 */
export function SubTabs({
  tabs,
  current,
}: {
  tabs: { href: string; label: string; count?: number }[];
  current: string;
}) {
  return (
    <div className="-mx-gutter -mt-section mb-4 flex gap-5 overflow-x-auto border-b border-border bg-surface px-gutter lg:-mx-8 lg:px-8">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`-mb-px whitespace-nowrap border-b-2 py-3 text-sm font-medium ${
            t.href === current
              ? "border-link text-ink"
              : "border-transparent text-ink-muted hover:text-ink"
          }`}
        >
          {t.label}
          {t.count !== undefined ? (
            <span className="ml-1 text-ink-faint">({t.count})</span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
