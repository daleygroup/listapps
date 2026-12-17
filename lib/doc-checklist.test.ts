import { describe, expect, it } from "vitest";
import { appliesToSide, docChecklist } from "./doc-checklist";

const types = [
  {
    id: "1",
    name: "Purchase agreement",
    category: "Under Contract",
    client_type: "all",
    required: true,
  },
  {
    id: "2",
    name: "Buyer agency",
    category: "Buyer Documents",
    client_type: "buyer",
    required: true,
  },
  {
    id: "3",
    name: "Listing agreement",
    category: "Listing Documents",
    client_type: "seller",
    required: true,
  },
  {
    id: "4",
    name: "Nice to have",
    category: "General",
    client_type: "all",
    required: false,
  },
  {
    id: "5",
    name: "Closing statement",
    category: null,
    client_type: null,
    required: true,
  },
];

describe("required-document checklist (T11)", () => {
  it("matches the deal side", () => {
    expect(appliesToSide("all", "buyer")).toBe(true);
    expect(appliesToSide("seller", "buyer")).toBe(false);
    expect(appliesToSide("buyer", "dual")).toBe(true);
    expect(appliesToSide(null, "seller")).toBe(true);
  });

  it("lists required types for a buyer deal, grouped, with what is uploaded", () => {
    const out = docChecklist(types, "buyer", [
      { document_type_id: "1", review_status: "approved" },
      { document_type_id: "2", review_status: "pending" },
      { document_type_id: null, review_status: "pending" },
    ]);
    expect(out.map((g) => g.category)).toEqual([
      "Under Contract",
      "Buyer Documents",
      "Other",
    ]);
    expect(out[0].items[0]).toMatchObject({ uploaded: 1, approved: true });
    expect(out[1].items[0]).toMatchObject({ uploaded: 1, approved: false });
    expect(out[2].items[0]).toMatchObject({ uploaded: 0, approved: false });
  });

  it("a dual deal needs both sides' documents", () => {
    const names = docChecklist(types, "dual", [])
      .flatMap((g) => g.items)
      .map((i) => i.name);
    expect(names).toContain("Buyer agency");
    expect(names).toContain("Listing agreement");
    expect(names).not.toContain("Nice to have");
  });
});
