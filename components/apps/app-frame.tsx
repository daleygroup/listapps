import { Suspense, type ReactNode } from "react";
import { appBySlug, builtMenu, type AppSlug } from "@/lib/apps/registry";
import { canCustomize } from "@/lib/services/can-customize";
import { AppMenuBar } from "./app-menu";

/**
 * Every app's frame: data-app recolors everything inside to the app's kit,
 * then the app's menu bar, then the page.
 */
export function AppFrame({
  slug,
  children,
}: {
  slug: AppSlug | "home";
  children: ReactNode;
}) {
  return (
    <div data-app={slug} className="flex flex-1 flex-col">
      {slug === "home" ? null : (
        <Suspense fallback={<div className="app-menu min-h-tap" />}>
          <Menu slug={slug} />
        </Suspense>
      )}
      <Suspense
        fallback={
          <p className="px-gutter py-section text-sm text-ink-muted">
            Loading...
          </p>
        }
      >
        <main className="w-full min-w-0 px-gutter py-section lg:px-8">
          {children}
        </main>
      </Suspense>
    </div>
  );
}

async function Menu({ slug }: { slug: AppSlug }) {
  const app = appBySlug(slug);
  const custom = app.customizeHref && (await canCustomize());
  return (
    <AppMenuBar
      label={app.name}
      items={builtMenu(slug)}
      customizeHref={custom ? app.customizeHref : undefined}
    />
  );
}
