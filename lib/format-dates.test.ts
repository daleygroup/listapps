import { describe, expect, it } from "vitest";
import { dateTime, shortDate } from "./format";

describe("dates in the account's time zone", () => {
  it("an evening call in Chicago stays on its own day", () => {
    // 8:15 PM Central on Dec 16 is 02:15 UTC on Dec 17.
    expect(shortDate("2026-12-17T02:15:00Z", "America/Chicago")).toBe(
      "Dec 16, 2026",
    );
    expect(dateTime("2026-12-17T02:15:00+00:00", "America/Chicago")).toBe(
      "Dec 16, 2026, 8:15 PM",
    );
  });
  it("plain dates show exactly as entered", () => {
    expect(shortDate("2026-12-17", "America/Los_Angeles")).toBe("Dec 17, 2026");
  });
  it("a bad zone falls back instead of crashing", () => {
    expect(shortDate("2026-12-17T02:15:00Z", "Not/AZone")).toBe("Dec 16, 2026");
  });
});
