import { describe, expect, it } from "vitest";
import { closeoutTags, closeoutTodo } from "./closeout";

const home = {
  address_line1: "1 Oak St",
  city: "Alabaster",
  state: "AL",
  postal_code: "35007",
};

describe("closeout updates", () => {
  it("makes year tags from the side and closing date", () => {
    expect(closeoutTags("buyer", "2026-07-31")).toEqual([
      "Closed 2026",
      "Buyer 2026",
    ]);
    expect(closeoutTags("dual", "2025-01-02")).toEqual(["Closed 2025"]);
    expect(closeoutTags("seller", null)).toEqual([]);
  });

  it("offers the new address only to buyers who don't have it", () => {
    const deal = { ...home, side: "buyer", closed_date: "2026-07-31" };
    expect(
      closeoutTodo(deal, {
        address_line1: null,
        city: null,
        state: null,
        postal_code: null,
        tags: ["closed 2026"],
      }),
    ).toEqual({ tags: ["Buyer 2026"], address: true });
    expect(
      closeoutTodo(deal, {
        address_line1: "1  oak st",
        city: "Alabaster",
        state: "AL",
        postal_code: "35007",
        tags: ["Closed 2026", "Buyer 2026"],
      }),
    ).toEqual({ tags: [], address: false });
    expect(
      closeoutTodo(
        { ...deal, side: "seller" },
        { ...home, address_line1: "9 Elm", tags: [] },
      ).address,
    ).toBe(false);
  });
});
