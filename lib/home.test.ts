import { describe, expect, it } from "vitest";
import { firstName, greeting, hourIn, weekRange } from "./home";

describe("home helpers", () => {
  it("week runs Monday to Sunday", () => {
    expect(weekRange("2026-12-16")).toEqual({
      start: "2026-12-14",
      end: "2026-12-20",
    });
    expect(weekRange("2026-12-20")).toEqual({
      start: "2026-12-14",
      end: "2026-12-20",
    });
    expect(weekRange("2026-12-31")).toEqual({
      start: "2026-12-28",
      end: "2027-01-03",
    });
  });

  it("greets by the account's hour", () => {
    const evening = new Date("2026-12-17T02:15:00Z"); // 8:15 PM Chicago
    expect(hourIn("America/Chicago", evening)).toBe(20);
    expect(greeting(20)).toBe("Good evening");
    expect(greeting(9)).toBe("Good morning");
    expect(greeting(13)).toBe("Good afternoon");
  });

  it("first name from the name, else the email", () => {
    expect(firstName("Joseph Daley", null)).toBe("Joseph");
    expect(firstName(null, "pat.smith@example.com")).toBe("Pat");
    expect(firstName(null, null)).toBe("");
  });
});
