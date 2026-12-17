import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { auditCsv } = await import("./staff-logs");

const row = (over: Record<string, unknown> = {}) => ({
  id: "1",
  occurredAt: new Date("2026-12-16T12:00:00Z"),
  action: "contact.changed",
  targetType: "contacts",
  targetId: "t",
  accountId: "a",
  accountName: "The Team, LLC",
  actorName: "Pat",
  sessionId: null,
  reason: null,
  before: null,
  after: { phone: "205" },
  ...over,
});

describe("audit CSV", () => {
  it("quotes commas and JSON", () => {
    const csv = auditCsv([row()]);
    const [head, line] = csv.trim().split("\r\n");
    expect(head.startsWith("occurred_at,action,account")).toBe(true);
    expect(line).toBe(
      '2026-12-16T12:00:00.000Z,contact.changed,"The Team, LLC",Pat,contacts,t,,,,"{""phone"":""205""}"',
    );
  });

  it("stops spreadsheet formulas from running", () => {
    const csv = auditCsv([row({ actorName: "=HYPERLINK(1)" })]);
    expect(csv).toContain(",'=HYPERLINK(1),");
  });
});
