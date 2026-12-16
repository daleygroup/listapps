"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/trakkt/dashboard", label: "Dashboard" },
  { href: "/trakkt", label: "Deals" },
  { href: "/trakkt/tasks", label: "Tasks" },
  { href: "/pulse", label: "Contacts" },
];

/** Sub-navigation shared by Trakkt and Pulse. */
export function CrmNav() {
  const path = usePathname();
  const active = (href: string) =>
    href === "/trakkt"
      ? path === "/trakkt" || /^\/trakkt\/(?!tasks|dashboard)/.test(path)
      : path.startsWith(href);
  return (
    <nav className="flex gap-1 border-b border-border px-gutter py-2">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-control px-3 py-1.5 text-sm font-medium ${
            active(l.href)
              ? "bg-surface-muted text-primary"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
