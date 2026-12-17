import { describe, expect, it } from "vitest";
import { fieldIsSet, firedLists } from "./task-triggers";

const lists = [
  {
    id: "pend",
    applies_to: "all",
    trigger_type: "status",
    trigger_value: "pending",
  },
  {
    id: "h1",
    applies_to: "all",
    trigger_type: "stage",
    trigger_value: "Hurdle #1",
  },
  {
    id: "list",
    applies_to: "seller",
    trigger_type: "stage",
    trigger_value: "Hurdle #1",
  },
  {
    id: "fha",
    applies_to: "all",
    trigger_type: "field",
    trigger_value: "fha_or_va_loan",
  },
  {
    id: "oh",
    applies_to: "seller",
    trigger_type: "field",
    trigger_value: "open_house_date",
  },
  { id: "man", applies_to: "all", trigger_type: "manual", trigger_value: null },
];
const st = (stageName: string | null, status: string, custom = {}) => ({
  stageName,
  status,
  custom,
});

describe("task lists that start on their own", () => {
  it("reads yes/no and filled fields", () => {
    expect(fieldIsSet("True")).toBe(true);
    expect(fieldIsSet("False")).toBe(false);
    expect(fieldIsSet("2026-12-20 10:00:00")).toBe(true);
    expect(fieldIsSet("")).toBe(false);
    expect(fieldIsSet(undefined)).toBe(false);
  });

  it("fires on a new stage and status, matching the deal side", () => {
    expect(
      firedLists(
        lists,
        "buyer",
        st("New", "signed"),
        st("Hurdle #1", "pending"),
      ),
    ).toEqual(["pend", "h1"]);
    expect(
      firedLists(
        lists,
        "seller",
        st("New", "pending"),
        st("Hurdle #1", "pending"),
      ),
    ).toEqual(["h1", "list"]);
  });

  it("does not fire again when nothing changed", () => {
    expect(
      firedLists(
        lists,
        "buyer",
        st("Hurdle #1", "pending"),
        st("Hurdle #1", "pending"),
      ),
    ).toEqual([]);
  });

  it("fires when a field is newly set", () => {
    expect(
      firedLists(
        lists,
        "dual",
        st(null, "pending", { fha_or_va_loan: "False" }),
        st(null, "pending", {
          fha_or_va_loan: "True",
          open_house_date: "2026-12-20 10:00:00",
        }),
      ),
    ).toEqual(["fha", "oh"]);
  });
});
