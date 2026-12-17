import { describe, expect, it } from "vitest";
import { dueState, todayIn } from "./due";

// 8:15 PM in Birmingham on Dec 16 is already Dec 17 in UTC.
const NOW = new Date("2026-12-17T02:15:00Z");
const Z = "America/Chicago";

describe("dueState", () => {
  it("uses the account's day, not UTC", () => {
    expect(todayIn(Z, NOW)).toBe("2026-12-16");
    expect(dueState("2026-12-16", Z, NOW)).toBe("today");
  });

  it("late, tomorrow, this week, later", () => {
    expect(dueState("2026-12-15", Z, NOW)).toBe("late");
    expect(dueState("2026-12-17", Z, NOW)).toBe("tomorrow");
    expect(dueState("2026-12-23", Z, NOW)).toBe("week");
    expect(dueState("2026-12-24", Z, NOW)).toBe("later");
  });

  it("crosses month and year ends", () => {
    const nye = new Date("2026-12-31T18:00:00Z");
    expect(dueState("2027-01-01", Z, nye)).toBe("tomorrow");
  });

  it("falls back on a bad zone", () => {
    expect(todayIn("Not/AZone", NOW)).toBe("2026-12-16");
  });
});
