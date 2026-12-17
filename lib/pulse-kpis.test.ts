import { describe, expect, it } from "vitest";
import {
  countIn,
  delta,
  hoursText,
  periods,
  speedToAction,
} from "./pulse-kpis";

describe("Pulse dashboard numbers", () => {
  it("splits the last 30 days from the 30 before", () => {
    expect(periods("2026-12-17")).toEqual({
      now: { start: "2026-11-18", end: "2026-12-17" },
      before: { start: "2026-10-19", end: "2026-11-17" },
    });
  });

  it("counts dates in a range, ignoring blanks", () => {
    expect(
      countIn(
        ["2026-12-01T10:00:00Z", "2026-11-17", null, "2026-12-17"],
        "2026-11-18",
        "2026-12-17",
      ),
    ).toBe(2);
  });

  it("says up, down or same", () => {
    expect(delta(5, 2)).toEqual({
      dir: "up",
      text: "Up 3 from the 30 days before",
    });
    expect(delta(1, 4).dir).toBe("down");
    expect(delta(0, 0).dir).toBe("same");
  });

  it("finds the middle wait before the first touch", () => {
    const people = [
      { id: "a", created_at: "2026-12-01T10:00:00Z" },
      { id: "b", created_at: "2026-12-01T10:00:00Z" },
      { id: "c", created_at: "2026-12-01T10:00:00Z" },
      { id: "d", created_at: "2026-12-01T10:00:00Z" },
    ];
    const touches = [
      { contact_id: "a", occurred_at: "2026-12-01T11:00:00Z" },
      { contact_id: "a", occurred_at: "2026-12-01T10:30:00Z" },
      { contact_id: "b", occurred_at: "2026-12-01T14:00:00Z" },
      { contact_id: "c", occurred_at: "2026-11-30T10:00:00Z" },
    ];
    expect(speedToAction(people, touches)).toEqual({
      hours: 2.3,
      untouched: 2,
    });
    expect(speedToAction([], [])).toEqual({ hours: null, untouched: 0 });
  });

  it("writes waits in plain words", () => {
    expect(hoursText(0.25)).toBe("15 min");
    expect(hoursText(3.5)).toBe("3.5 hours");
    expect(hoursText(72)).toBe("3 days");
    expect(hoursText(null)).toBe("None yet");
  });
});
