import { describe, expect, it } from "vitest";
import { addDays, anchorDate, dueShifts } from "./due-shift";

const templates = new Map([
  ["insp", { due_anchor: "home_inspection_deadline", due_offset_days: -2 }],
  ["close", { due_anchor: "forecasted_closed_date", due_offset_days: 1 }],
  ["made", { due_anchor: "created", due_offset_days: 3 }],
]);
const deal = (
  row: Record<string, unknown>,
  custom: Record<string, unknown>,
) => ({
  row,
  custom,
});

describe("due dates follow deal dates (T3)", () => {
  it("adds days across a month end", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("reads built-in columns and custom fields", () => {
    const d = deal(
      { forecast_close_date: "2027-01-15" },
      { home_inspection_deadline: "2026-12-20 00:00:00" },
    );
    expect(anchorDate("forecasted_closed_date", d)).toBe("2027-01-15");
    expect(anchorDate("home_inspection_deadline", d)).toBe("2026-12-20");
    expect(anchorDate("nothing_here", d)).toBeNull();
  });

  it("moves tasks still on the calculated date and leaves hand-set ones", () => {
    const before = deal(
      { forecast_close_date: "2027-01-15" },
      { home_inspection_deadline: "2026-12-20" },
    );
    const after = deal(
      { forecast_close_date: "2027-01-22" },
      { home_inspection_deadline: "2026-12-23" },
    );
    const tasks = [
      { id: "a", due_on: "2026-12-18", task_template_id: "insp" },
      { id: "b", due_on: "2027-01-16", task_template_id: "close" },
      { id: "c", due_on: "2027-01-10", task_template_id: "close" }, // by hand
      { id: "d", due_on: "2026-12-20", task_template_id: "made" },
      { id: "e", due_on: null, task_template_id: null },
    ];
    expect(dueShifts(tasks, templates, before, after)).toEqual([
      { id: "a", due_on: "2026-12-21" },
      { id: "b", due_on: "2027-01-23" },
    ]);
  });

  it("fills a blank due date when the anchor date is first set, and clears it when removed", () => {
    const none = deal({}, {});
    const set = deal({ forecast_close_date: "2027-02-01" }, {});
    const task = [{ id: "x", due_on: null, task_template_id: "close" }];
    expect(dueShifts(task, templates, none, set)).toEqual([
      { id: "x", due_on: "2027-02-02" },
    ]);
    const due = [{ id: "x", due_on: "2027-02-02", task_template_id: "close" }];
    expect(dueShifts(due, templates, set, none)).toEqual([
      { id: "x", due_on: null },
    ]);
  });
});
