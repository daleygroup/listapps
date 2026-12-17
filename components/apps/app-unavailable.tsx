import Link from "next/link";
import { appBySlug, type AppSlug } from "@/lib/apps/registry";
import { AppIcon } from "./app-icon";

/**
 * Shown instead of an app that is not built yet (6.15). Uses only the
 * registry's approved one-line job; the "What it will do for you" list waits
 * for Joseph's wording, and "Tell me when it is ready" waits until interest
 * can be saved.
 */
export function AppUnavailable({ slug }: { slug: AppSlug }) {
  const app = appBySlug(slug);
  return (
    <div
      data-app={slug}
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-gutter py-16 text-center"
    >
      <AppIcon slug={slug} size={64} className="rounded-card" />
      <span className="mt-5 rounded-pill border border-app-border bg-app-tint px-3 py-0.5 text-xs font-bold uppercase tracking-wide text-app-ink">
        Coming soon
      </span>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
        {app.name} is on the way
      </h1>
      <p className="mt-3 text-base text-ink-muted">{app.job}</p>
      <Link
        href="/pulse"
        className="mt-8 inline-flex min-h-tap items-center rounded-control border border-border-strong bg-surface px-5 text-sm font-semibold text-ink hover:bg-surface-muted"
      >
        Back to Pulse
      </Link>
    </div>
  );
}
