import { describe, expect, it } from "vitest";
import { localInputValue, loggedAt } from "./logged-at";

const NOW = new Date("2026-12-17T15:00:00Z");

describe("loggedAt", () => {
  it("reads a Central wall time in winter (UTC minus 6)", () => {
    expect(
      loggedAt("2026-12-17T08:30", "America/Chicago", NOW).toISOString(),
    ).toBe("2026-12-17T14:30:00.000Z");
  });
  it("reads a Central wall time in summer (UTC minus 5)", () => {
    expect(
      loggedAt("2026-07-04T10:00", "America/Chicago", NOW).toISOString(),
    ).toBe("2026-07-04T15:00:00.000Z");
  });
  it("treats blank, junk and future times as now", () => {
    expect(loggedAt("", "America/Chicago", NOW)).toBe(NOW);
    expect(loggedAt("yesterday", "America/Chicago", NOW)).toBe(NOW);
    expect(loggedAt("2026-12-18T08:00", "America/Chicago", NOW)).toBe(NOW);
  });
  it("round-trips with localInputValue", () => {
    const v = localInputValue(NOW, "America/Chicago");
    expect(v).toBe("2026-12-17T09:00");
    expect(loggedAt(v, "America/Chicago", NOW).toISOString()).toBe(
      NOW.toISOString(),
    );
  });
});
