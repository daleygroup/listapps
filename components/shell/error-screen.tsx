"use client";

import Link from "next/link";

/**
 * Shown when a page or a save fails. In production the server hides the
 * exact reason, so this explains what to try and gives a reference code
 * support can look up in the logs.
 */
export function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="px-gutter py-section lg:px-8">
      <div className="max-w-xl rounded-card border border-border bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">
          That didn&rsquo;t work
        </h1>
        <p className="mt-2 text-sm text-ink-body">
          Nothing was lost. This usually means you don&rsquo;t have permission
          for that change, or the connection dropped. Try again, and if it keeps
          happening, send the reference code below to support.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-ink-muted">
            Reference: <code>{error.digest}</code>
          </p>
        ) : null}
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            onClick={reset}
            className="h-8 rounded-control bg-primary px-4 text-sm font-semibold text-primary-ink hover:bg-primary-hover"
          >
            Try again
          </button>
          <Link
            href="/trakkt"
            className="text-sm text-link hover:text-link-hover"
          >
            Go to Deals
          </Link>
        </div>
      </div>
    </main>
  );
}
