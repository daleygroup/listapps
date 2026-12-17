import { describe, expect, it } from "vitest";
import { applyCustomValues } from "./custom-values";

describe("applyCustomValues", () => {
  it("stores, joins, converts and clears values", () => {
    const f = new FormData();
    f.set("cf:birthday", "1990-04-02");
    f.set("cf:met_at", "2026-12-17T09:30");
    f.append("cf:likes", "Pools");
    f.append("cf:likes", "Big yards");
    f.set("cf:old", "");
    f.set("cf:not_listed", "ignored");
    const out = applyCustomValues(
      { old: "x", keep: "y" },
      f,
      "birthday,met_at,likes,old,Bad-Key",
    );
    expect(out).toEqual({
      keep: "y",
      birthday: "1990-04-02",
      met_at: "2026-12-17 09:30:00",
      likes: "Pools; Big yards",
    });
  });
});
