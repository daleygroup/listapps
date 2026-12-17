/**
 * ListApps app registry (design system v1, docs/design). The only place app
 * names, jobs, icons and menus live. Icons are Lucide (ISC license), 24x24,
 * stroke 2, round caps and joins. Color comes from the app kit tokens.
 * A menu item shows only when its route is in BUILT_ROUTES; the rest stay
 * hidden until built.
 */

export type AppSlug =
  | "pulse"
  | "trakkt"
  | "listvault"
  | "reach"
  | "curb"
  | "openly"
  | "ops"
  | "stash"
  | "atlas";

export interface AppMenuItem {
  label: string;
  href: string;
}
export interface AppMeta {
  slug: AppSlug;
  /** Whether the app has working screens in this build (not a placeholder). */
  built?: boolean;
  /** Where the app's Customize link goes, for people who may change settings. */
  customizeHref?: string;
  name: string;
  job: string;
  audience: string;
  parent?: AppSlug;
  href: string;
  iconPaths: string[];
  menu: AppMenuItem[];
}

export const APPS: AppMeta[] = [
  {
    slug: "pulse",
    built: true,
    customizeHref: "/pulse/settings",
    name: "Pulse",
    job: "Your CRM: contacts, pipeline, tasks and notes. Free with every account.",
    audience: "Free for everyone",
    href: "/pulse",
    iconPaths: ["M22 12h-4l-3 9L9 3l-3 9H2"],
    menu: [
      { label: "Dashboard", href: "/pulse/dashboard" },
      { label: "Contacts", href: "/pulse" },
      { label: "Pipeline", href: "/pulse/pipeline" },
      { label: "Tasks", href: "/pulse/tasks" },
      { label: "Calendar", href: "/pulse/calendar" },
      { label: "Reports", href: "/pulse/reports" },
      { label: "Smart lists", href: "/pulse/lists" },
      { label: "Imports", href: "/pulse/imports" },
    ],
  },
  {
    slug: "trakkt",
    built: true,
    customizeHref: "/trakkt/settings",
    name: "Trakkt",
    job: "Contract to close: stages, task lists, documents, dates and commissions.",
    audience: "For teams and brokerages",
    href: "/trakkt",
    iconPaths: [
      "M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z",
      "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2",
      "m9 14 2 2 4-4",
    ],
    menu: [
      { label: "Dashboard", href: "/trakkt/dashboard" },
      { label: "Deals", href: "/trakkt" },
      { label: "Tasks", href: "/trakkt/tasks" },
      { label: "Documents", href: "/trakkt/documents" },
      { label: "Sign Desk", href: "/trakkt/sign-desk" },
      { label: "Vendors", href: "/trakkt/vendors" },
      { label: "Reports", href: "/trakkt/reports" },
    ],
  },
  {
    slug: "listvault",
    name: "ListVault",
    job: "Turn a listing into finished print and digital marketing, branded and compliant.",
    audience: "For every agent",
    href: "/listvault",
    iconPaths: [
      "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z",
      "M13.5 6.5h.01",
      "M17.5 10.5h.01",
      "M8.5 7.5h.01",
      "M6.5 12.5h.01",
    ],
    menu: [
      { label: "Listings", href: "/listvault" },
      { label: "Collections", href: "/listvault/collections" },
      { label: "Templates", href: "/listvault/templates" },
      { label: "Designer", href: "/listvault/designer" },
      { label: "Brand kit", href: "/listvault/brand" },
      { label: "Assets", href: "/listvault/assets" },
    ],
  },
  {
    slug: "reach",
    name: "Reach",
    job: "Email campaigns and drips for your Pulse database.",
    audience: "Paid add-on to Pulse",
    parent: "pulse",
    href: "/reach",
    iconPaths: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
    menu: [
      { label: "Campaigns", href: "/reach" },
      { label: "Drips", href: "/reach/drips" },
      { label: "Templates", href: "/reach/templates" },
      { label: "Reports", href: "/reach/reports" },
    ],
  },
  {
    slug: "curb",
    name: "Curb",
    job: "A link page for every listing that builds and updates itself.",
    audience: "For every agent",
    href: "/curb",
    iconPaths: [
      "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
      "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    ],
    menu: [],
  },
  {
    slug: "openly",
    name: "Openly",
    job: "Post and claim open house and showing coverage across the office.",
    audience: "For offices and brokerages",
    href: "/openly",
    iconPaths: [
      "M13 4h3a2 2 0 0 1 2 2v14",
      "M2 20h3",
      "M13 20h9",
      "M10 12v.01",
      "M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z",
    ],
    menu: [
      { label: "Opportunities", href: "/openly" },
      { label: "My shifts", href: "/openly/mine" },
      { label: "Posted by me", href: "/openly/posted" },
      { label: "Office report", href: "/openly/report" },
    ],
  },
  {
    slug: "ops",
    name: "Ops",
    job: "The operations panel for admins and directors of operations.",
    audience: "For teams and brokerages",
    href: "/ops",
    iconPaths: [
      "M4 3h5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z",
      "M15 3h5a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z",
      "M15 12h5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z",
      "M4 16h5a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z",
    ],
    menu: [],
  },
  {
    slug: "stash",
    name: "Stash",
    job: "Inventory inside Ops: signs, riders, lockboxes and supplies.",
    audience: "Part of Ops",
    parent: "ops",
    href: "/ops/stash",
    iconPaths: [
      "m7.5 4.27 9 5.15",
      "M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z",
      "m3.3 7 8.7 5 8.7-5",
      "M12 22V12",
    ],
    menu: [],
  },
  {
    slug: "atlas",
    name: "Atlas",
    job: "A training library for onboarding new agents and coaching clients.",
    audience: "For brokerages and coaches",
    href: "/atlas",
    iconPaths: [
      "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
      "M22 10v6",
      "M6 12.5V16a6 3 0 0 0 12 0v-3.5",
    ],
    menu: [],
  },
];

export const appBySlug = (slug: AppSlug) => APPS.find((a) => a.slug === slug)!;

/** Routes that exist today. A menu item is shown only when its href is here. */
export const BUILT_ROUTES = new Set<string>([
  "/pulse",
  "/pulse/calendar",
  "/pulse/dashboard",
  "/pulse/reports",
  "/pulse/tasks",
  "/trakkt",
  "/trakkt/dashboard",
  "/trakkt/tasks",
]);

export const builtMenu = (slug: AppSlug): AppMenuItem[] =>
  appBySlug(slug).menu.filter((m) => BUILT_ROUTES.has(m.href));

/**
 * The menu item a path belongs to: the longest matching href, with the
 * Customize link counted as an item so settings pages light it up.
 */
export function activeMenuHref(
  path: string,
  items: { href: string }[],
): string | null {
  let best: string | null = null;
  for (const { href } of items) {
    const hit = path === href || path.startsWith(`${href}/`);
    if (hit && (!best || href.length > best.length)) best = href;
  }
  return best;
}
