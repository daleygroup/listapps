"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const BASE = [
  {
    title: "Customers",
    items: [
      { href: "/staff/accounts", label: "Accounts" },
      { href: "/staff", label: "People and view as", exact: true as const },
    ],
  },
];
const SAFETY = {
  title: "Safety",
  items: [
    { href: "/staff/sessions", label: "View-as sessions" },
    { href: "/staff/audit", label: "Audit log" },
  ],
};

/** Left menu of the staff console (AD-1). Only rendered for ListApps staff. */
export function StaffConsoleNav({ showLogs }: { showLogs: boolean }) {
  const path = usePathname();
  const GROUPS = showLogs ? [...BASE, SAFETY] : BASE;
  return (
    <nav aria-label="Staff console" className="flex flex-col gap-4">
      <span className="inline-flex w-fit items-center rounded-full bg-ink px-3 py-1 text-xs font-bold text-surface">
        Staff console
      </span>
      {GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-1">
          <p className="px-2 text-xs font-bold uppercase tracking-wide text-ink-muted">
            {g.title}
          </p>
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {g.items.map((i) => {
              const on =
                "exact" in i && i.exact
                  ? path === i.href
                  : path === i.href || path.startsWith(`${i.href}/`);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex min-h-tap items-center rounded-control px-2 text-sm font-semibold ${
                      on
                        ? "bg-brand-50 text-brand-700"
                        : "text-ink-soft hover:bg-surface-muted"
                    }`}
                  >
                    {i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
