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
  deleteTestUser,
  listAccounts,
  listUsers,
  requireAdminStaff,
  setSuspended,
  startTestSignIn,
} = await import("./platform-admin");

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
      deleteTestUser(sql, OWNER, SELF_FLAGGED),
    ).rejects.toBeInstanceOf(AdminError);
    await expect(deleteTestUser(sql, OWNER, CUSTOMER)).rejects.toBeInstanceOf(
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
    await expect(deleteTestUser(sql, SALES, TESTER)).rejects.toBeInstanceOf(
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

describe("deleting a genuine test user", () => {
  // D-017: the database keeps every membership row, so a full delete is
  // refused. It must fail with a plain message and change nothing.
  it("is refused cleanly and changes nothing", async () => {
    await expect(deleteTestUser(sql, OWNER, TESTER)).rejects.toThrow(
      /cannot be fully deleted yet/,
    );
    expect(
      await sql`select 1 from public.users where id = ${TESTER}`,
    ).toHaveLength(1);
    expect(
      await sql`select 1 from auth.users where id = ${TESTER}`,
    ).toHaveLength(1);
    expect(
      await sql`select 1 from public.audit_logs
                where action = 'admin.test_user_deleted' and target_id = ${TESTER}`,
    ).toHaveLength(0);
  });

  it("still lists every non-personal account", async () => {
    const accounts = await listAccounts(sql);
    expect(accounts.every((a) => a.accountType !== "individual")).toBe(true);
  });
});
