import { describe, expect, it } from "vitest";
import { statusFromDates } from "./deal-status";

describe("statusFromDates", () => {
  it("moves forward to the furthest date entered", () => {
    expect(statusFromDates("pipeline", { signed_date: "2026-01-01" })).toBe(
      "signed",
    );
    expect(
      statusFromDates("signed", {
        signed_date: "2026-01-01",
        under_contract_date: "2026-02-01",
      }),
    ).toBe("pending");
    expect(statusFromDates("pending", { closed_date: "2026-03-01" })).toBe(
      "closed",
    );
  });

  it("never moves backward", () => {
    expect(statusFromDates("pending", { signed_date: "2026-01-01" })).toBe(
      "pending",
    );
    expect(statusFromDates("closed", {})).toBe("closed");
  });

  it("leaves status alone with no dates", () => {
    expect(statusFromDates("pipeline", {})).toBe("pipeline");
  });

  it("a lost date marks it lost, unless it already closed", () => {
    expect(statusFromDates("pending", { lost_date: "2026-01-01" })).toBe(
      "lost",
    );
    expect(statusFromDates("closed", { lost_date: "2026-01-01" })).toBe(
      "closed",
    );
  });

  it("does not revive expired deals from old dates", () => {
    expect(statusFromDates("expired", { signed_date: "2026-01-01" })).toBe(
      "expired",
    );
  });
});
