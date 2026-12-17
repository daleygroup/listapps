import { describe, expect, it } from "vitest";
import { readColumns, readSort, sortRows } from "./list-sort";

describe("list sorting", () => {
  const rows = [
    { n: "b", d: "2026-12-20", p: 300 },
    { n: "a", d: null, p: 100 },
    { n: "c", d: "2026-12-01", p: null },
    { n: "d", d: "2026-12-20", p: 200 },
  ];

  it("sorts both ways with empty values last", () => {
    expect(sortRows(rows, (r) => r.d, "asc").map((r) => r.n)).toEqual([
      "c",
      "b",
      "d",
      "a",
    ]);
    expect(sortRows(rows, (r) => r.d, "desc").map((r) => r.n)).toEqual([
      "b",
      "d",
      "c",
      "a",
    ]);
    expect(sortRows(rows, (r) => r.p, "desc").map((r) => r.n)).toEqual([
      "b",
      "d",
      "a",
      "c",
    ]);
  });

  it("compares text without case and numbers inside text naturally", () => {
    const t = [{ n: "Lot 10" }, { n: "lot 9" }, { n: "Alpha" }];
    expect(sortRows(t, (r) => r.n, "asc").map((r) => r.n)).toEqual([
      "Alpha",
      "lot 9",
      "Lot 10",
    ]);
  });

  it("reads sort and columns from the URL safely", () => {
    const keys = ["client", "close", "price"] as const;
    const fb = { key: "close" as const, dir: "asc" as const };
    expect(readSort("price", "desc", keys, fb)).toEqual({
      key: "price",
      dir: "desc",
    });
    expect(readSort("drop table", "desc", keys, fb)).toEqual(fb);
    expect(readSort("client", "sideways", keys, fb).dir).toBe("asc");
    expect(readColumns("price,nope,client", keys)).toEqual(["client", "price"]);
    expect(readColumns("", keys)).toEqual(["client", "close", "price"]);
    expect(readColumns("nope", keys)).toEqual(["client", "close", "price"]);
  });
});
