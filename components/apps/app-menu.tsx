"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeMenuHref, type AppMenuItem } from "@/lib/apps/registry";

/**
 * The app's own menu bar under the header (D-UX-1, 5.2): the app's tint,
 * the active tab in app ink with a 3 px underline, and Customize at the far
 * right for people who may change the app's settings.
 */
export function AppMenuBar({
  label,
  items,
  customizeHref,
}: {
  label: string;
  items: AppMenuItem[];
  customizeHref?: string;
}) {
  const path = usePathname();
  const all = customizeHref
    ? [...items, { label: "Customize", href: customizeHref }]
    : items;
  const active = activeMenuHref(path, all);
  return (
    <nav
      aria-label={`${label} menu`}
      className="app-menu flex overflow-x-auto overflow-y-hidden px-gutter lg:px-8"
    >
      {items.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          aria-current={active === m.href ? "page" : undefined}
          className="flex min-h-tap items-center whitespace-nowrap px-3 text-sm font-medium"
        >
          {m.label}
        </Link>
      ))}
      {customizeHref ? (
        <Link
          href={customizeHref}
          aria-current={active === customizeHref ? "page" : undefined}
          className="ml-auto flex min-h-tap items-center gap-1.5 whitespace-nowrap px-3 text-sm font-medium"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 7h-9" />
            <path d="M14 17H5" />
            <circle cx="17" cy="17" r="3" />
            <circle cx="7" cy="7" r="3" />
          </svg>
          Customize
        </Link>
      ) : null}
    </nav>
  );
}
