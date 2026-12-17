import { describe, expect, it } from "vitest";
import { keyDates } from "./key-dates";

describe("keyDates (D-UX-20)", () => {
  it("merges built-in and account date fields, soonest first", () => {
    const out = keyDates(
      {
        under_contract_date: "2026-12-01",
        forecast_close_date: "2027-01-10",
        closed_date: null,
      },
      {
        home_inspection_deadline: "2026-12-11 00:00:00",
        earnest_money_due_date: "2026-12-04",
        not_a_date: "Closing Attorney",
        unused: "2026-12-05",
      },
      [
        { field_key: "home_inspection_deadline", label: "Inspection deadline" },
        { field_key: "earnest_money_due_date", label: "Earnest money due" },
        { field_key: "not_a_date", label: "Held by" },
        { field_key: "missing", label: "Appraisal" },
      ],
    );
    expect(out).toEqual([
      { label: "Under contract", date: "2026-12-01" },
      { label: "Earnest money due", date: "2026-12-04" },
      { label: "Inspection deadline", date: "2026-12-11" },
      { label: "Expected close", date: "2027-01-10" },
    ]);
  });
});
