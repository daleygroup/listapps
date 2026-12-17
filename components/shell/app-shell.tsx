import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import type { ShellView } from "@/lib/services/app-shell";
import { AppSwitcher } from "./app-switcher";
import { Logo } from "@/components/brand/logo";
import { StaffMenu } from "./staff-menu";

export function AppShell({
  header,
  banner,
  children,
}: {
  /** The header, usually `<ShellHeader>` inside a Suspense boundary. */
  header: ReactNode;
  /** The impersonation banner slot; stays pinned above the header. */
  banner?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="sticky top-0 z-30">
        {banner}
        {header}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

export function ShellHeader({
  view,
  isStaff = false,
}: {
  view: ShellView;
  isStaff?: boolean;
}) {
  return (
    <header className="flex h-14 items-center justify-between gap-3 bg-nav px-gutter text-nav-ink">
      <div className="min-w-0">
        <Link href="/trakkt" className="block leading-tight">
          <Logo className="!text-base" />
        </Link>
        {view.accountName ? (
          <p className="truncate text-xs text-nav-ink/70">{view.accountName}</p>
        ) : null}
      </div>
      <form
        action="/search"
        role="search"
        className="hidden max-w-xl flex-1 md:block"
      >
        <label className="sr-only" htmlFor="global-search">
          Search everything
        </label>
        <input
          id="global-search"
          name="q"
          type="search"
          placeholder="Search people, deals, tasks, documents..."
          className="h-9 w-full rounded-control border border-transparent bg-nav-active px-3 text-sm text-nav-ink placeholder:text-nav-ink/60 outline-none focus:border-link focus:bg-[#212a31]"
        />
      </form>
      <div className="flex items-center gap-2">
        <Link
          href="/search"
          aria-label="Search"
          className="flex h-9 w-9 items-center justify-center rounded-control bg-nav-active text-nav-ink md:hidden"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </Link>
        {isStaff ? <StaffMenu /> : null}
        <Suspense fallback={null}>
          <AppSwitcher apps={view.apps} />
        </Suspense>
        <Link
          href="/settings"
          aria-label={
            view.userName ? `Settings for ${view.userName}` : "Settings"
          }
          className="flex h-9 w-9 items-center justify-center rounded-pill bg-nav-active text-sm font-semibold text-nav-ink"
        >
          {initials(view.userName)}
        </Link>
      </div>
    </header>
  );
}

function initials(name: string): string {
  return name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
