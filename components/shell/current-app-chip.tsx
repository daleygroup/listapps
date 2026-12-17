"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { APPS } from "@/lib/apps/registry";
import { AppIcon } from "@/components/apps/app-icon";

/** The app you are in, next to the logo (5.1). Platform pages show nothing. */
export function CurrentAppChip() {
  const path = usePathname();
  const app = APPS.find(
    (a) => path === a.href || path.startsWith(`${a.href}/`),
  );
  if (!app) {
    const platform = path.startsWith("/home")
      ? {
          href: "/home",
          name: "Home",
          d: [
            "m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
            "M9 22V12h6v10",
          ],
        }
      : path.startsWith("/settings")
        ? {
            href: "/settings",
            name: "Settings",
            d: [
              "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
              "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
            ],
          }
        : null;
    if (!platform) return null;
    return (
      <Link
        href={platform.href}
        data-app="home"
        className="flex min-w-0 items-center gap-2 rounded-control px-1.5 py-1 hover:bg-surface-muted"
      >
        <span
          aria-hidden
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-app-border bg-app-tint text-app-icon"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {platform.d.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        </span>
        <span className="truncate text-base font-bold">{platform.name}</span>
      </Link>
    );
  }
  return (
    <Link
      href={app.href}
      className="flex min-w-0 items-center gap-2 rounded-control px-1.5 py-1 hover:bg-surface-muted"
    >
      <AppIcon slug={app.slug} size={28} />
      <span className="truncate text-base font-bold">{app.name}</span>
    </Link>
  );
}
