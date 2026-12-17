import { describe, expect, it } from "vitest";
import { pickWatcher, watcherCandidates } from "./watchers";

const members = [
  { id: "b", name: "Blake" },
  { id: "a", name: "Avery" },
  { id: "c", name: "Casey" },
];

describe("watcherCandidates", () => {
  it("leaves out people already watching and sorts A-Z", () => {
    expect(watcherCandidates(members, ["c"]).map((m) => m.id)).toEqual([
      "a",
      "b",
    ]);
  });
  it("is empty when everyone is watching", () => {
    expect(watcherCandidates(members, ["a", "b", "c"])).toEqual([]);
  });
});

describe("pickWatcher", () => {
  it("accepts a teammate", () => {
    expect(pickWatcher(" a ", members)).toBe("a");
  });
  it("refuses someone outside the person's teams", () => {
    expect(pickWatcher("someone-else", members)).toBeNull();
  });
  it("refuses an empty value", () => {
    expect(pickWatcher(null, members)).toBeNull();
    expect(pickWatcher("", members)).toBeNull();
  });
});
