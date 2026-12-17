import { appBySlug, type AppSlug } from "@/lib/apps/registry";

/**
 * An app's chip: its icon in the app's own colors (tint fill, border, icon
 * stroke), read from the app kit tokens through data-app. ListVault shimmers.
 */
export function AppIcon({
  slug,
  size = 32,
  className = "",
}: {
  slug: AppSlug;
  size?: number;
  className?: string;
}) {
  const app = appBySlug(slug);
  return (
    <span
      data-app={slug}
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-control border border-app-border bg-app-tint text-app-icon ${slug === "listvault" ? "lv-shine" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {app.iconPaths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}
