import { describe, expect, it } from "vitest";
import { leadSourceReport, NO_SOURCE } from "./lead-source-report";

describe("leadSourceReport", () => {
  const sources = [
    { id: "z", name: "Zillow" },
    { id: "r", name: "Referral" },
  ];
  it("counts people, deals, closed and GCI per source", () => {
    const rows = leadSourceReport(
      sources,
      [
        { lead_source_id: "r" },
        { lead_source_id: "r" },
        { lead_source_id: null },
      ],
      [
        { lead_source_id: "r", status: "closed", gci: "9000" },
        { lead_source_id: "r", status: "pending", gci: 5000 },
        { lead_source_id: "z", status: "closed", gci: 3000 },
        { lead_source_id: null, status: "closed", gci: 99999 },
      ],
    );
    expect(rows.map((r) => r.name)).toEqual(["Referral", "Zillow", NO_SOURCE]);
    expect(rows[0]).toEqual({
      name: "Referral",
      people: 2,
      deals: 2,
      closed: 1,
      gci: 9000,
      rate: 50,
    });
    expect(rows[2].people).toBe(1);
  });
  it("leaves the rate empty when a source has no deals", () => {
    const rows = leadSourceReport(sources, [{ lead_source_id: "z" }], []);
    expect(rows).toHaveLength(1);
    expect(rows[0].rate).toBeNull();
  });
});
