import { describe, expect, it } from "vitest";
import { activityByAgent, sortAgents } from "./agent-activity";

const members = [
  { id: "a", name: "Ann" },
  { id: "b", name: "Bo" },
];

describe("activityByAgent", () => {
  it("counts each kind per member and totals them", () => {
    const rows = activityByAgent(
      members,
      [
        { user_id: "a", kind: "call" },
        { user_id: "a", kind: "call" },
        { user_id: "a", kind: "note" },
        { user_id: "b", kind: "text" },
        { user_id: "b", kind: "stage_change" },
        { user_id: null, kind: "call" },
      ],
      [{ completed_by_user_id: "b" }, { completed_by_user_id: null }],
    );
    const ann = rows.find((r) => r.id === "a")!;
    const bo = rows.find((r) => r.id === "b")!;
    expect(ann).toMatchObject({ call: 2, note: 1, total: 3, tasks: 0 });
    expect(bo).toMatchObject({ text: 1, tasks: 1, total: 2 });
  });

  it("keeps members with nothing and adds unknown users", () => {
    const rows = activityByAgent(
      members,
      [{ user_id: "z", kind: "email" }],
      [],
    );
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.id === "z")?.name).toBe("Former team member");
    expect(rows.find((r) => r.id === "a")?.total).toBe(0);
  });
});

describe("sortAgents", () => {
  it("sorts by a count, most first, then by name", () => {
    const rows = activityByAgent(members, [{ user_id: "b", kind: "call" }], []);
    expect(sortAgents(rows, "call").map((r) => r.id)).toEqual(["b", "a"]);
    expect(sortAgents(rows, "name").map((r) => r.id)).toEqual(["a", "b"]);
  });
});
