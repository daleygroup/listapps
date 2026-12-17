import { describe, expect, it } from "vitest";
import { byMonth, dealIncome, type IncomeDeal } from "./income";

const S = {
  default_buyer_percent: 2.75,
  listing_percent_field: "lp",
  buyer_percent_field: "bp",
};

const deal = (over: Partial<IncomeDeal>): IncomeDeal => ({
  id: "d",
  side: "buyer",
  status: "pending",
  sale_price: 300000,
  list_price: null,
  gci: null,
  closed_date: null,
  forecast_close_date: "2026-12-20",
  custom: {},
  ...over,
});

describe("dealIncome", () => {
  it("uses the deal's own GCI when it has one", () => {
    expect(dealIncome(deal({ gci: 9000 }), S)).toMatchObject({
      gci: 9000,
      estimated: false,
    });
  });

  it("buyer: the deal's buyer agent %, else the account default", () => {
    expect(dealIncome(deal({ custom: { bp: "3.0" } }), S).gci).toBe(9000);
    expect(dealIncome(deal({}), S)).toMatchObject({
      gci: 8250,
      estimated: true,
    });
  });

  it("listing: price x (listing % minus buyer agent %)", () => {
    const d = deal({
      side: "seller",
      sale_price: null,
      list_price: 400000,
      custom: { lp: "3.5", bp: "2.5" },
    });
    expect(dealIncome(d, S).gci).toBe(4000);
  });

  it("listing with no buyer agent % uses the default buyer %", () => {
    const d = deal({ side: "seller", custom: { lp: "5.75" } });
    expect(dealIncome(d, S).gci).toBe(9000);
  });

  it("team keeps is GCI minus every line paid out", () => {
    const d = deal({
      gci: 10000,
      commission_lines: [
        { payee_kind: "agent", amount: 5000 },
        { payee_kind: "brokerage", amount: "1000" },
        { payee_kind: "team", amount: 4000 },
      ],
    });
    expect(dealIncome(d, S).keeps).toBe(4000);
  });

  it("no settings and no GCI gives zero, not a guess", () => {
    expect(dealIncome(deal({}), null)).toMatchObject({
      gci: 0,
      estimated: false,
    });
  });
});

describe("byMonth", () => {
  it("groups by close month, closed deals by closed date, undated apart", () => {
    const { months, undated } = byMonth(
      [
        deal({ id: "a", gci: 1000, forecast_close_date: "2026-12-05" }),
        deal({ id: "b", gci: 2000, forecast_close_date: "2026-12-28" }),
        deal({
          id: "c",
          status: "closed",
          gci: 500,
          closed_date: "2026-11-02",
          forecast_close_date: "2026-12-01",
        }),
        deal({ id: "d", forecast_close_date: null }),
      ],
      S,
    );
    expect(months.map((m) => [m.label, m.closings, m.gci])).toEqual([
      ["Nov 2026", 1, 500],
      ["Dec 2026", 2, 3000],
    ]);
    expect(undated.map((d) => d.id)).toEqual(["d"]);
  });
});
