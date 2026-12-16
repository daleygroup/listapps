import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  address,
  fullName,
  money,
  phone,
  shortDate,
} from "./format";

describe("format helpers", () => {
  it("money shows whole dollars and blanks for missing values", () => {
    expect(money(312500)).toBe("$312,500");
    expect(money("9000.49")).toBe("$9,000");
    expect(money(null)).toBe("");
    expect(money("")).toBe("");
  });

  it("shortDate reads a date column without shifting the day", () => {
    expect(shortDate("2026-12-01")).toBe("Dec 1, 2026");
    expect(shortDate("2026-12-01T23:30:00Z")).toBe("Dec 1, 2026");
    expect(shortDate(null)).toBe("");
  });

  it("fullName and address skip blanks", () => {
    expect(fullName({ first_name: "Ann", last_name: null })).toBe("Ann");
    expect(fullName(null)).toBe("");
    expect(address({ address_line1: "1 Main St", city: "Hoover" })).toBe(
      "1 Main St, Hoover",
    );
    expect(address({})).toBe("No address yet");
  });

  it("phone formats US numbers and leaves others alone", () => {
    expect(phone("+12055550100")).toBe("(205) 555-0100");
    expect(phone("+442071234567")).toBe("+442071234567");
  });
});

describe("deal statuses", () => {
  it("have a label and a style for every status the database allows", () => {
    const sqlText = readFileSync(
      path.resolve(__dirname, "../db/migrations/0005_pulse_trakkt_core.up.sql"),
      "utf8",
    );
    const m = sqlText.match(
      /status text not null default 'pipeline' check \(status in\s*\(([^)]*)\)/,
    );
    expect(m).not.toBeNull();
    const allowed = [...m![1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort();
    expect(Object.keys(STATUS_LABELS).sort()).toEqual(allowed);
    expect(Object.keys(STATUS_STYLES).sort()).toEqual(allowed);
  });
});
