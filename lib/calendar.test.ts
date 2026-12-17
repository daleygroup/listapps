import { describe, expect, it } from "vitest";
import { calRange, calShift, calTitle, daysBetween } from "./calendar";

describe("calendar ranges", () => {
  it("month covers whole weeks, Sunday first", () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    expect(calRange("month", "2026-12-17")).toEqual({
      start: "2026-11-29",
      end: "2027-01-02",
    });
  });

  it("week, day and agenda", () => {
    expect(calRange("week", "2026-12-17")).toEqual({
      start: "2026-12-13",
      end: "2026-12-19",
    });
    expect(calRange("day", "2026-12-17")).toEqual({
      start: "2026-12-17",
      end: "2026-12-17",
    });
    expect(calRange("agenda", "2026-12-17").end).toBe("2027-01-15");
  });

  it("moves back and forward", () => {
    expect(calShift("month", "2026-01-31", -1)).toBe("2025-12-01");
    expect(calShift("week", "2026-12-17", 1)).toBe("2026-12-24");
    expect(calShift("day", "2026-12-31", 1)).toBe("2027-01-01");
  });

  it("lists days and titles", () => {
    expect(daysBetween("2026-12-30", "2027-01-01")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
    expect(calTitle("month", "2026-12-17")).toBe("December 2026");
    expect(calTitle("week", "2026-12-17")).toBe("Dec 13 to Dec 19, 2026");
  });
});
