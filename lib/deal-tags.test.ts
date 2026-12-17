import { describe, expect, it } from "vitest";
import { cleanTagName, findTag, tagsToAdd } from "./deal-tags";

const tags = [
  { id: "1", name: "VA loan" },
  { id: "2", name: "Cash" },
  { id: "3", name: "New build" },
];

describe("cleanTagName", () => {
  it("tidies spacing and caps length", () => {
    expect(cleanTagName("  New   build ")).toBe("New build");
    expect(cleanTagName("x".repeat(80))).toHaveLength(50);
  });
  it("returns null for blank input", () => {
    expect(cleanTagName("   ")).toBeNull();
    expect(cleanTagName(null)).toBeNull();
  });
});

describe("findTag", () => {
  it("matches regardless of case", () => {
    expect(findTag(tags, "va LOAN")?.id).toBe("1");
    expect(findTag(tags, "FHA")).toBeUndefined();
  });
});

describe("tagsToAdd", () => {
  it("leaves out tags already on the deal and sorts A-Z", () => {
    expect(tagsToAdd(tags, ["1"]).map((t) => t.name)).toEqual([
      "Cash",
      "New build",
    ]);
  });
});
