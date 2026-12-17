import { describe, expect, it } from "vitest";
import { describeLine, linesForDeal, parseLines } from "./commission-template";

describe("commission templates", () => {
  it("drops malformed lines", () => {
    expect(
      parseLines([
        { payee_kind: "royalty", percent: "6" },
        { payee_kind: "nobody", percent: 5 },
        { payee_kind: "tc", amount: "" },
        "x",
      ]),
    ).toEqual([
      {
        payee_kind: "royalty",
        payee_name: null,
        percent: 6,
        basis: "gci",
        amount: null,
      },
    ]);
    expect(parseLines(null)).toEqual([]);
  });

  it("works out referral, then royalty and split on what is left", () => {
    const lines = parseLines([
      { payee_kind: "referral", payee_name: "Referral co", percent: 25 },
      { payee_kind: "royalty", percent: 6, basis: "left" },
      { payee_kind: "tc", amount: 395 },
      { payee_kind: "agent", percent: 70, basis: "left" },
    ]);
    expect(linesForDeal(lines, 10000).map((l) => l.amount)).toEqual([
      2500, 450, 395, 4658.5,
    ]);
  });

  it("leaves percent lines blank when the deal has no GCI", () => {
    const lines = parseLines([
      { payee_kind: "royalty", percent: 6 },
      { payee_kind: "tc", amount: 395 },
    ]);
    expect(linesForDeal(lines, null).map((l) => l.amount)).toEqual([null, 395]);
  });

  it("describes a line in plain words", () => {
    const [a, b] = parseLines([
      { payee_kind: "agent", percent: 70, basis: "left" },
      { payee_kind: "tc", amount: 1395 },
    ]);
    expect(describeLine(a)).toBe("70% of what's left");
    expect(describeLine(b)).toBe("$1,395");
  });
});
