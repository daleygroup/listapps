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
  if (!app) return null;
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
