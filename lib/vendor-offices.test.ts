import { describe, expect, it } from "vitest";
import {
  contactLines,
  kindFromName,
  officeDisplayName,
  phoneKey,
  pretickedIds,
  proposeOffices,
  type ImportedVendor,
} from "./vendor-offices";

const v = (
  id: string,
  company: string,
  contact: string,
  phone: string | null,
  account = "a1",
): ImportedVendor => ({
  id,
  account_id: account,
  company_name: company,
  contact_name: contact,
  phone,
  email: null,
  company_id: null,
});

describe("officeDisplayName", () => {
  it("drops the person's name from the end", () => {
    expect(officeDisplayName("Acme - Midtown - Pat Lee", "Pat Lee")).toBe(
      "Acme Midtown",
    );
    expect(officeDisplayName("Acme Title - Sam Ray", "Sam Ray")).toBe(
      "Acme Title",
    );
  });
  it("keeps an office name that is not a person", () => {
    expect(officeDisplayName("Acme Title - Midtown", "Pat Lee")).toBe(
      "Acme Title Midtown",
    );
    expect(officeDisplayName("Acme Midtown", "Pat Lee")).toBe("Acme Midtown");
  });
});

describe("proposeOffices", () => {
  it("groups people who share an office phone or office name", () => {
    const out = proposeOffices([
      v("1", "Acme Midtown", "Jo Day", "205.555.0100"),
      v("2", "Acme - Midtown - Pat Lee", "Pat Lee", "2055550100"),
      v("3", "Acme Title - Midtown", "Sam Ray", null),
      v("4", "Other Bank", "Kim Fox", "205-555-0199"),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].members.map((m) => m.id).sort()).toEqual(["1", "2", "3"]);
    expect(out[0].name).toBe("Acme Midtown");
    expect(out[0].office_phone).toBe("205-555-0100");
    expect(out[1].kind).toBe("Lender");
  });

  it("never groups across accounts", () => {
    const out = proposeOffices([
      v("1", "Acme", "Jo Day", "2055550100", "a1"),
      v("2", "Acme", "Pat Lee", "2055550100", "a2"),
    ]);
    expect(out).toHaveLength(2);
  });

  it("flags the same person listed twice", () => {
    const out = proposeOffices([
      v("1", "Acme Mortgage", "Kim Fox", "2055550100"),
      v("2", "Acme Mortgage", "Kim Fox", null),
    ]);
    expect(out[0].possibleDuplicates).toEqual(["Kim Fox"]);
  });

  it("skips people already in an office", () => {
    expect(
      proposeOffices([{ ...v("1", "Acme", "Jo", null), company_id: "c1" }]),
    ).toEqual([]);
  });
});

describe("helpers", () => {
  it("phoneKey keeps the last 10 digits", () => {
    expect(phoneKey("+1 (205) 555-0100")).toBe("2055550100");
    expect(phoneKey("555-0100")).toBeNull();
  });
  it("kindFromName guesses only from clear words", () => {
    expect(kindFromName("Acme Home Inspections")).toBe("Home inspector");
    expect(kindFromName("Acme Termite")).toBe("Termite");
    expect(kindFromName("Smith Partners")).toBe("");
  });
  it("contactLines falls back to the office phone and fax", () => {
    const lines = contactLines(
      { phone: "205-555-0100", direct_phone: "205-555-0111", email: "a@b.co" },
      { office_phone: "(205) 555-0100", fax: "205-555-0102" },
    );
    expect(lines.map((l) => l.label)).toEqual([
      "Direct",
      "Office",
      "Fax",
      "Email",
    ]);
  });
});

describe("real-world shapes", () => {
  it("person first, office second", () => {
    expect(officeDisplayName("Pat Lee - Acme Mortgage", "Pat  Lee")).toBe(
      "Acme Mortgage",
    );
  });
  it("names the office after what most people share", () => {
    const out = proposeOffices([
      v("1", "Acme - Jo Day", "Jo Day", "2055550100"),
      v("2", "Acme Midtown", "Pat Lee", "2055550100"),
      v("3", "Acme - Midtown - Sam Ray", "Sam Ray", "2055550100"),
    ]);
    expect(out[0].name).toBe("Acme Midtown");
  });
});

describe("pretickedIds", () => {
  const people = [
    {
      id: "lo",
      company_id: "bank",
      works_with_id: null,
      auto_add_to_deal: false,
    },
    {
      id: "asst",
      company_id: "bank",
      works_with_id: "lo",
      auto_add_to_deal: false,
    },
    {
      id: "proc",
      company_id: "bank",
      works_with_id: "lo",
      auto_add_to_deal: false,
    },
    {
      id: "atty",
      company_id: "title",
      works_with_id: null,
      auto_add_to_deal: true,
    },
    {
      id: "front",
      company_id: "title",
      works_with_id: null,
      auto_add_to_deal: false,
    },
  ];
  it("an office shows everyone there and ticks the marked people", () => {
    expect(pretickedIds({ kind: "office", id: "title" }, people)).toEqual({
      shown: ["atty", "front"],
      ticked: ["atty"],
    });
  });
  it("a loan officer brings their assistant and processor", () => {
    expect(pretickedIds({ kind: "person", id: "lo" }, people).ticked).toEqual([
      "lo",
      "asst",
      "proc",
    ]);
  });
});
