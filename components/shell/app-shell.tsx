import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import type { ShellView } from "@/lib/services/app-shell";
import { AppSwitcher } from "./app-switcher";
import { Logo } from "@/components/brand/logo";
import { StaffMenu } from "./staff-menu";
import { CurrentAppChip } from "./current-app-chip";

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
    <header className="flex h-header items-center justify-between gap-3 border-b border-border bg-surface px-gutter text-ink lg:px-8">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Link href="/home" aria-label="ListApps home" className="shrink-0">
          <Logo className="!text-lg max-sm:[&>span:last-child]:hidden" />
        </Link>
        <span
          aria-hidden
          className="h-6 w-px shrink-0 bg-border max-sm:hidden"
        />
        <Suspense fallback={null}>
          <CurrentAppChip />
        </Suspense>
        {view.accountName ? (
          <span className="hidden truncate rounded-pill border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-ink-soft md:inline">
            {view.accountName}
          </span>
        ) : null}
      </div>
      <form
        action="/search"
        role="search"
        className="hidden max-w-md flex-1 lg:block"
      >
        <label className="sr-only" htmlFor="global-search">
          Search everything
        </label>
        <input
          id="global-search"
          name="q"
          type="search"
          placeholder="Search people, deals, tasks, documents..."
          className="h-10 w-full rounded-control border border-border-strong bg-surface-muted px-3 text-sm text-ink placeholder:text-ink-muted outline-none focus:border-brand-600 focus:bg-surface"
        />
      </form>
      <div className="flex shrink-0 items-center sm:gap-1">
        <Link
          href="/search"
          aria-label="Search"
          className="flex h-11 w-10 items-center justify-center rounded-control text-ink-soft hover:bg-surface-muted sm:w-11 lg:hidden"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-5 w-5"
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
          <AppSwitcher />
        </Suspense>
        <Link
          href="/settings"
          aria-label={
            view.userName ? `Settings for ${view.userName}` : "Settings"
          }
          className="ml-1 flex h-9 w-9 items-center justify-center rounded-pill bg-brand-600 text-sm font-semibold text-primary-ink"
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
