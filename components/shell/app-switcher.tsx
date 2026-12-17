"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { APPS } from "@/lib/apps/registry";
import { AppIcon } from "@/components/apps/app-icon";

/**
 * App launcher (5.1). A native <details> panel, so it opens without
 * JavaScript. Three columns of app tiles in each app's colors; apps not built
 * yet are dimmed with no link. Which apps count as open moves to the database
 * once D-023 is approved.
 */
export function AppSwitcher() {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  const current = APPS.find(
    (a) => pathname === a.href || pathname.startsWith(`${a.href}/`),
  );
  const close = () => ref.current?.removeAttribute("open");

  return (
    <details ref={ref} className="group relative" data-app={current?.slug}>
      <summary
        className="flex h-11 w-10 cursor-pointer sm:w-11 list-none items-center justify-center rounded-control text-ink-soft hover:bg-surface-muted group-open:bg-app-tint group-open:text-app-ink [&::-webkit-details-marker]:hidden"
        aria-label="Apps"
      >
        <span aria-hidden className="grid grid-cols-3 gap-[3px]">
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} className="block h-1 w-1 rounded-pill bg-current" />
          ))}
        </span>
      </summary>

      <nav
        aria-label="Applications"
        className="fixed inset-x-0 top-header z-40 max-h-[calc(100vh-var(--la-header-height))] overflow-y-auto border-b border-border bg-surface p-3 text-ink shadow-popover sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[340px] sm:rounded-card sm:border"
      >
        <ul className="grid grid-cols-3 gap-1">
          {APPS.map((app) => {
            const active = app.slug === current?.slug;
            const tile = (
              <>
                <AppIcon slug={app.slug} size={40} />
                <span className="text-xs font-semibold">{app.name}</span>
                {app.built ? null : (
                  <span className="text-[11px] font-medium text-ink-muted">
                    Coming soon
                  </span>
                )}
              </>
            );
            return (
              <li key={app.slug} data-app={app.slug}>
                {app.built ? (
                  <Link
                    href={app.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-control p-2 text-center hover:bg-app-hover ${active ? "bg-app-tint" : ""}`}
                  >
                    {tile}
                  </Link>
                ) : (
                  <div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-control p-2 text-center opacity-70">
                    {tile}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </details>
  );
}
