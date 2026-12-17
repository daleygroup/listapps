import { describe, expect, it } from "vitest";
import {
  groupByCategory,
  matchesVendor,
  parseDealVendorRole,
  parseVendorForm,
  tidyCategory,
  vendorLabel,
} from "./vendors";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("parseVendorForm", () => {
  it("accepts a company with a category and tidies values", () => {
    const r = parseVendorForm(
      form({
        category: " title ",
        company_name: "  Acme   Title ",
        email: "Closer@Acme.COM",
        phone: "205-555-0100",
      }),
    );
    expect(r).toEqual({
      ok: true,
      value: {
        category: "Title",
        company_name: "Acme Title",
        contact_name: null,
        email: "closer@acme.com",
        phone: "205-555-0100",
        address: null,
        notes: null,
      },
    });
  });

  it("needs a category", () => {
    expect(parseVendorForm(form({ company_name: "Acme" }))).toEqual({
      ok: false,
      error: "Pick or type a category.",
    });
  });

  it("needs a company or a contact name", () => {
    const r = parseVendorForm(form({ category: "Lender" }));
    expect(r.ok).toBe(false);
  });

  it("accepts a contact name alone", () => {
    const r = parseVendorForm(
      form({ category: "Inspector", contact_name: "Pat" }),
    );
    expect(r.ok).toBe(true);
  });

  it("refuses a bad email", () => {
    const r = parseVendorForm(
      form({ category: "Lender", company_name: "Bank", email: "not-an-email" }),
    );
    expect(r).toEqual({
      ok: false,
      error: "That email address does not look right.",
    });
  });

  it("ignores any account id sent by the browser", () => {
    const r = parseVendorForm(
      form({ category: "Title", company_name: "X", account_id: "evil" }),
    );
    expect(r.ok && "account_id" in r.value).toBe(false);
  });

  it("keeps line breaks in notes but caps length", () => {
    const r = parseVendorForm(
      form({
        category: "Title",
        company_name: "X",
        notes: "a\nb" + "c".repeat(3000),
      }),
    );
    expect(r.ok && r.value.notes?.startsWith("a\nb")).toBe(true);
    expect(r.ok && r.value.notes?.length).toBe(2000);
  });
});

describe("tidyCategory", () => {
  it("matches suggestions regardless of case", () => {
    expect(tidyCategory("HOME WARRANTY")).toBe("Home warranty");
  });
  it("capitalizes an all-lowercase custom category", () => {
    expect(tidyCategory("stager")).toBe("Stager");
  });
  it("leaves deliberate mixed case alone", () => {
    expect(tidyCategory("HVAC McGee")).toBe("HVAC McGee");
  });
});

describe("parseDealVendorRole", () => {
  it("defaults to the vendor's category", () => {
    expect(parseDealVendorRole("", "Title")).toBe("Title");
    expect(parseDealVendorRole(null, "lender")).toBe("Lender");
  });
  it("uses the typed role", () => {
    expect(parseDealVendorRole("  appraiser ", "Lender")).toBe("Appraiser");
  });
});

describe("vendorLabel", () => {
  it("combines company and contact", () => {
    expect(vendorLabel({ company_name: "Acme", contact_name: "Jo" })).toBe(
      "Acme (Jo)",
    );
    expect(vendorLabel({ company_name: null, contact_name: "Jo" })).toBe("Jo");
    expect(vendorLabel({ company_name: null, contact_name: null })).toBe(
      "Unnamed vendor",
    );
  });
});

describe("groupByCategory", () => {
  it("groups case-insensitively and sorts", () => {
    const g = groupByCategory([
      {
        id: "1",
        category: "title",
        company_name: "Zed Title",
        contact_name: null,
      },
      { id: "2", category: "Lender", company_name: "Bank", contact_name: null },
      {
        id: "3",
        category: "Title",
        company_name: "Acme Title",
        contact_name: null,
      },
    ]);
    expect(g.map((x) => x.category)).toEqual(["Lender", "Title"]);
    expect(g[1].vendors.map((v) => v.id)).toEqual(["3", "1"]);
  });
});

describe("matchesVendor", () => {
  const v = {
    id: "1",
    category: "Title",
    company_name: "Acme Title",
    contact_name: "Jane Closer",
    email: "jane@acme.com",
    phone: "(205) 555-0100",
  };
  it("matches text fields", () => {
    expect(matchesVendor(v, "jane")).toBe(true);
    expect(matchesVendor(v, "TITLE")).toBe(true);
    expect(matchesVendor(v, "lender")).toBe(false);
  });
  it("matches phone digits whatever the formatting", () => {
    expect(matchesVendor(v, "555-0100")).toBe(true);
    expect(matchesVendor(v, "12")).toBe(false);
  });
  it("empty query matches everything", () => {
    expect(matchesVendor(v, "  ")).toBe(true);
  });
});
