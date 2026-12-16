import { Suspense } from "react";
import { CrmNav } from "@/components/apps/crm-nav";

export default function Layout({ children }: LayoutProps<"/trakkt">) {
  return (
    <>
      <Suspense fallback={<div className="h-12 border-b border-border" />}>
        <CrmNav />
      </Suspense>
      <Suspense
        fallback={
          <p className="px-gutter py-section text-sm text-ink-muted">
            Loading...
          </p>
        }
      >
        <main className="mx-auto w-full max-w-6xl px-gutter py-section">
          {children}
        </main>
      </Suspense>
    </>
  );
}
