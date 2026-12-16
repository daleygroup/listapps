import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export const metadata = {
  title: "ListApps | Software for real estate teams",
  description: "The all-in-one platform for real estate teams. Coming soon.",
  robots: { index: false, follow: false },
};

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <Link
          href="/sign-in"
          className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90"
        >
          Team login
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
        <span className="mb-6 rounded-pill bg-surface-muted px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          Coming soon
        </span>
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Everything your real estate team runs on, in one place.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ink-muted">
          CRM, transactions, calling and marketing, built by agents for agents.
          We are in private development and opening to teams soon.
        </p>
      </main>
      <footer className="py-6 text-center text-xs text-ink-muted">
        ListApps
      </footer>
    </div>
  );
}
