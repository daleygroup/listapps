import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APPS, activeMenuHref, builtMenu } from "./registry";

const tokens = readFileSync(join(process.cwd(), "app/tokens.css"), "utf8");

describe("app registry", () => {
  it("every app has all five color tokens", () => {
    for (const app of APPS)
      for (const shade of ["icon", "ink", "tint", "hover", "border"])
        expect(tokens, `${app.slug} ${shade}`).toContain(
          `--la-app-${app.slug}-${shade}:`,
        );
  });

  it("every app has an icon file", () => {
    for (const app of APPS)
      expect(
        existsSync(join(process.cwd(), "public/brand/apps", `${app.slug}.svg`)),
        app.slug,
      ).toBe(true);
  });

  it("menus only show built pages", () => {
    expect(builtMenu("trakkt").map((m) => m.label)).toEqual([
      "Dashboard",
      "Deals",
      "Tasks",
    ]);
    expect(builtMenu("listvault")).toEqual([]);
  });

  it("picks the most specific menu item", () => {
    const items = [
      { href: "/trakkt" },
      { href: "/trakkt/tasks" },
      { href: "/trakkt/settings" },
    ];
    expect(activeMenuHref("/trakkt/abc-123", items)).toBe("/trakkt");
    expect(activeMenuHref("/trakkt/tasks", items)).toBe("/trakkt/tasks");
    expect(activeMenuHref("/trakkt/settings/income", items)).toBe(
      "/trakkt/settings",
    );
    expect(activeMenuHref("/pulse", items)).toBe(null);
  });
});
