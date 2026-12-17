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
      <div className="flex items-center gap-2">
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
