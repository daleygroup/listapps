import { describe, expect, it } from "vitest";
import {
  dueText,
  keyLabel,
  parseTrigger,
  triggerKey,
} from "./task-list-settings";

describe("parseTrigger", () => {
  it("reads stage, status and field triggers", () => {
    expect(parseTrigger("stage:L - Active")).toEqual({
      trigger_type: "stage",
      trigger_value: "L - Active",
    });
    expect(parseTrigger("field:open_house_date").trigger_type).toBe("field");
  });
  it("falls back to manual", () => {
    expect(parseTrigger("manual")).toEqual({
      trigger_type: "manual",
      trigger_value: null,
    });
    expect(parseTrigger("bogus:x").trigger_type).toBe("manual");
    expect(parseTrigger("stage:").trigger_type).toBe("manual");
    expect(parseTrigger(null).trigger_type).toBe("manual");
  });
  it("round-trips with triggerKey", () => {
    expect(triggerKey("stage", "Pipeline")).toBe("stage:Pipeline");
    expect(triggerKey("manual", null)).toBe("manual");
  });
});

describe("dueText", () => {
  const labels = { closed_settlement_date: "Closed date" };
  it("describes the due rule", () => {
    expect(dueText(3, "closed_settlement_date", labels)).toBe(
      "3 days after Closed date",
    );
    expect(dueText(-1, "closed_settlement_date", labels)).toBe(
      "1 day before Closed date",
    );
    expect(dueText(0, "closed_settlement_date", labels)).toBe("On Closed date");
    expect(dueText(null, "x", labels)).toBe("No due date");
  });
  it("humanizes unknown keys", () => {
    expect(keyLabel("f_1st_time_appt_met", {})).toBe("1st time appt met");
  });
});
