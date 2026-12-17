import path from "node:path";
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { migrateUp } from "@/lib/db/migrator";
import {
  startLocalPostgres,
  type LocalPostgres,
} from "@/lib/db/testing/local-postgres";
import { installAuthStub } from "@/lib/db/testing/rls";

vi.mock("server-only", () => ({}));

const {
  AdminError,
  createAccount,
  retireTestUser,
  getAccountDetail,
  listAccountTree,
  setMembershipRole,
  updateAccount,
  listAccounts,
  listUsers,
  requireAdminStaff,
  setSuspended,
  startTestSignIn,
} = await import("./platform-admin");
const { removeMembership } = await import("./offboarding");

/**
 * D-016: the owner's admin panel. Proves who may use it, that "test user"
 * comes only from server-written app_metadata (never from user_metadata,
 * which people can edit about themselves), and that real people are never
 * deleted or signed into.
 */
const DIR = path.resolve(__dirname, "../../db/migrations");

let pg: LocalPostgres;
let sql: Sql;
const uid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const OWNER = uid(1); // platform staff, owner
const SUPPORT = uid(2); // platform staff, support
const SALES = uid(3); // platform staff, sales
const RETIRED = uid(4); // platform staff, no longer active
const CUSTOMER = uid(5); // a real person
const SELF_FLAGGED = uid(6); // a real person who set listapps_test in user_metadata
const TESTER = uid(7); // a genuine test user, flagged by the server
const RETIREE = uid(8); // a genuine test user who is only a team member

/** An admin client that must never be reached in these tests. */
const noAdmin = new Proxy(
  {},
  {
    get() {
      throw new Error("the Supabase admin client should not be called");
    },
  },
) as never;

async function addUser(
  id: string,
  email: string,
  userMeta: Record<string, unknown>,
  appMeta: Record<string, unknown> = {},
) {
  await sql`insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
            values (${id}, ${email}, ${sql.json(userMeta as never)}, ${sql.json(appMeta as never)})`;
}

beforeAll(async () => {
  pg = await startLocalPostgres();
  sql = postgres(pg.url, { max: 4, onnotice: () => {} });
  await installAuthStub(sql);
  await migrateUp(sql, DIR);

  await addUser(OWNER, "owner@example.test", { full_name: "Owner" });
  await addUser(SUPPORT, "support@example.test", { full_name: "Support" });
  await addUser(SALES, "sales@example.test", { full_name: "Sales" });
  await addUser(RETIRED, "retired@example.test", { full_name: "Retired" });
  await addUser(CUSTOMER, "customer@example.test", { full_name: "Customer" });
  await addUser(SELF_FLAGGED, "sneaky@example.test", {
    full_name: "Sneaky",
    listapps_test: true,
  });
  await addUser(
    TESTER,
    "tester@example.test",
    { full_name: "Tester" },
    { listapps_test: true },
  );

  await sql`insert into public.platform_staff (user_id, staff_role, active) values
    (${OWNER}, 'owner', true),
    (${SUPPORT}, 'support', true),
    (${SALES}, 'sales', true),
    (${RETIRED}, 'owner', false)`;
}, 180_000);

afterAll(async () => {
  await sql?.end();
  pg?.stop();
});

describe("who may use the admin panel", () => {
  it("lets the active owner in", async () => {
    await expect(requireAdminStaff(sql, OWNER)).resolves.toBeUndefined();
  });

  it.each([
    ["support staff", SUPPORT],
    ["sales staff", SALES],
    ["a retired owner", RETIRED],
    ["a customer", CUSTOMER],
  ])("refuses %s", async (_label, id) => {
    await expect(requireAdminStaff(sql, id)).rejects.toBeInstanceOf(AdminError);
  });

  it("refuses to create a team for anyone but admin staff", async () => {
    await expect(
      createAccount(sql, SUPPORT, {
        name: "Sneaky Brokerage",
        accountType: "brokerage",
        parentId: null,
      }),
    ).rejects.toBeInstanceOf(AdminError);
  });
});

describe("test users come only from server-written app_metadata", () => {
  it("lists only the server-flagged user as a test user", async () => {
    const users = await listUsers(sql);
    const flag = (id: string) => users.find((u) => u.id === id)?.isTest;
    expect(flag(TESTER)).toBe(true);
    expect(flag(SELF_FLAGGED)).toBe(false);
    expect(flag(CUSTOMER)).toBe(false);
  });

  it("never deletes a real person, even one who flagged themselves", async () => {
    await expect(
      retireTestUser(sql, OWNER, SELF_FLAGGED),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(retireTestUser(sql, OWNER, CUSTOMER)).rejects.toBeInstanceOf(
      AdminError,
    );
    const left =
      await sql`select id from public.users where id in (${SELF_FLAGGED}, ${CUSTOMER})`;
    expect(left).toHaveLength(2);
  });

  it("never signs staff in as a real person, even one who flagged themselves", async () => {
    await expect(
      startTestSignIn(sql, noAdmin, OWNER, SELF_FLAGGED),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(
      startTestSignIn(sql, noAdmin, OWNER, CUSTOMER),
    ).rejects.toBeInstanceOf(AdminError);
  });

  it("refuses non-admin staff before touching a test user", async () => {
    await expect(
      startTestSignIn(sql, noAdmin, SUPPORT, TESTER),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(retireTestUser(sql, SALES, TESTER)).rejects.toBeInstanceOf(
      AdminError,
    );
  });
});

describe("suspending", () => {
  it("refuses to suspend yourself or another staff member", async () => {
    await expect(
      setSuspended(sql, noAdmin, OWNER, OWNER, true),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(
      setSuspended(sql, noAdmin, OWNER, SUPPORT, true),
    ).rejects.toBeInstanceOf(AdminError);
  });
});

describe("accounts list", () => {
  it("still lists every non-personal account", async () => {
    const accounts = await listAccounts(sql);
    expect(accounts.every((a) => a.accountType !== "individual")).toBe(true);
  });
});

describe("staff console accounts (AD-1, AD-2)", () => {
  let brokerageId: string;
  let teamId: string;
  let customerM: string;
  let testerM: string;
  const details = {
    name: "Console Team Renamed",
    timezone: "America/New_York",
    status: "active",
    phone: "",
    email: "",
    websiteUrl: "",
  };

  beforeAll(async () => {
    brokerageId = await createAccount(sql, OWNER, {
      name: "Console Brokerage",
      accountType: "brokerage",
      parentId: null,
    });
    teamId = await createAccount(sql, OWNER, {
      name: "Console Team",
      accountType: "team",
      parentId: brokerageId,
    });
    [{ id: customerM }] = await sql<{ id: string }[]>`
      insert into public.account_memberships (account_id, account_path, user_id, role, status)
      values (${teamId}, '', ${CUSTOMER}, 'owner', 'active') returning id`;
    [{ id: testerM }] = await sql<{ id: string }[]>`
      insert into public.account_memberships (account_id, account_path, user_id, role, status)
      values (${teamId}, '', ${TESTER}, 'member', 'active') returning id`;
  });

  it("lists the team under its brokerage in tree order", async () => {
    const tree = await listAccountTree(sql);
    const b = tree.findIndex((a) => a.id === brokerageId);
    const t = tree.findIndex((a) => a.id === teamId);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(t).toBeGreaterThan(b);
    expect(tree[t].depth).toBe(tree[b].depth + 1);
    expect(tree[t].members).toBe(2);
  });

  it("shows where an account sits and who is on it", async () => {
    const d = await getAccountDetail(sql, teamId);
    expect(d?.account.above.map((a) => a.id)).toEqual([brokerageId]);
    expect(d?.people.map((p) => p.role).sort()).toEqual(["member", "owner"]);
    expect(await getAccountDetail(sql, "not-a-uuid")).toBeNull();
  });

  it("lets only admin staff edit an account, and logs it", async () => {
    await expect(
      updateAccount(sql, SUPPORT, teamId, details),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(
      updateAccount(sql, OWNER, teamId, { ...details, timezone: "Mars/Base" }),
    ).rejects.toBeInstanceOf(AdminError);
    await updateAccount(sql, OWNER, teamId, details);
    const [row] =
      await sql`select name, timezone from public.accounts where id = ${teamId}`;
    expect(row).toEqual({
      name: "Console Team Renamed",
      timezone: "America/New_York",
    });
    const logged = await sql`
      select 1 from public.audit_logs
      where action = 'staff.account.updated' and target_id = ${teamId}
        and actor_user_id = ${OWNER}`;
    expect(logged).toHaveLength(1);
  });

  it("never leaves an account without an owner", async () => {
    await expect(
      setMembershipRole(sql, OWNER, customerM, {
        role: "member",
        brokerOfRecord: false,
      }),
    ).rejects.toThrow(/only owner/);
    await expect(
      setMembershipRole(sql, SUPPORT, testerM, {
        role: "owner",
        brokerOfRecord: false,
      }),
    ).rejects.toBeInstanceOf(AdminError);
    await setMembershipRole(sql, OWNER, testerM, {
      role: "owner",
      brokerOfRecord: true,
    });
    await setMembershipRole(sql, OWNER, customerM, {
      role: "member",
      brokerOfRecord: false,
    });
    const roles = await sql`
      select role, is_broker_of_record from public.account_memberships
      where account_id = ${teamId} order by role`;
    expect(roles).toEqual([
      { role: "member", is_broker_of_record: false },
      { role: "owner", is_broker_of_record: true },
    ]);
  });

  it("removes someone through offboarding as staff, keeping the last owner", async () => {
    await expect(
      removeMembership(sql, {
        membershipId: testerM,
        actorUserId: OWNER,
        asStaff: true,
      }),
    ).rejects.toThrow(/last owner/);
    await removeMembership(sql, {
      membershipId: customerM,
      actorUserId: OWNER,
      asStaff: true,
    });
    const [m] = await sql`
      select status, removed_by_user_id from public.account_memberships where id = ${customerM}`;
    expect(m).toEqual({ status: "removed", removed_by_user_id: OWNER });
  });
});

describe("retiring a genuine test user (D-017)", () => {
  it("refuses while they are a team's only owner, and changes nothing", async () => {
    const teamId = await createAccount(sql, OWNER, {
      name: "Retire Owner Team",
      accountType: "team",
      parentId: await createAccount(sql, OWNER, {
        name: "Retire Owner Brokerage",
        accountType: "brokerage",
        parentId: null,
      }),
    });
    await sql`
      insert into public.account_memberships (account_id, account_path, user_id, role, status)
      values (${teamId}, '', ${TESTER}, 'owner', 'active')`;
    await expect(retireTestUser(sql, OWNER, TESTER)).rejects.toThrow(
      /only owner of a team/,
    );
    const [u] = await sql`select status from public.users where id = ${TESTER}`;
    expect(u.status).toBe("active");
  });

  it("blocks sign-in, hides them, removes team memberships, keeps every record", async () => {
    await addUser(
      RETIREE,
      "retiree@example.test",
      { full_name: "Retiree" },
      {
        listapps_test: true,
      },
    );
    const teamId = await createAccount(sql, OWNER, {
      name: "Retire Member Team",
      accountType: "team",
      parentId: await createAccount(sql, OWNER, {
        name: "Retire Member Brokerage",
        accountType: "brokerage",
        parentId: null,
      }),
    });
    await sql`
      insert into public.account_memberships (account_id, account_path, user_id, role, status)
      values (${teamId}, '', ${RETIREE}, 'member', 'active')`;
    const TESTER = RETIREE;
    await sql`insert into auth.sessions (user_id) values (${TESTER})`;
    await retireTestUser(sql, OWNER, TESTER);
    const [u] = await sql`select status from public.users where id = ${TESTER}`;
    expect(u.status).toBe("suspended");
    const [au] = await sql`
      select banned_until > now() as banned,
             (raw_app_meta_data ->> 'listapps_retired')::boolean as retired
      from auth.users where id = ${TESTER}`;
    expect(au).toEqual({ banned: true, retired: true });
    expect(
      await sql`select 1 from auth.sessions where user_id = ${TESTER}`,
    ).toHaveLength(0);
    expect(
      await sql`
        select 1 from public.account_memberships m
        join public.accounts a on a.id = m.account_id
        where m.user_id = ${TESTER} and m.status <> 'removed'
          and a.account_type <> 'individual'`,
    ).toHaveLength(0);
    expect((await listUsers(sql)).some((x) => x.id === TESTER)).toBe(false);
    expect(
      await sql`select 1 from public.audit_logs
                where action = 'admin.test_user_retired' and target_id = ${TESTER}`,
    ).toHaveLength(1);
  });
});
