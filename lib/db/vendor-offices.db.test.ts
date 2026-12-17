import path from "node:path";
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrateUp } from "./migrator";
import {
  startLocalPostgres,
  type LocalPostgres,
} from "./testing/local-postgres";
import { asUser, installAuthStub } from "./testing/rls";

/**
 * D-021 vendor offices, role sets and the works-with link, against the real
 * migrations. A second brokerage's offices are invisible; a team member can
 * add an office and put people in it; nobody can link a person to another
 * account's office or person; role sets are setup (owners and admins only);
 * offices and roles are never deleted.
 *
 * Tree (generic names): brk-a ── team-a1 ; brk-b (unrelated)
 */
const DIR = path.resolve(__dirname, "../../db/migrations");

let pg: LocalPostgres;
let sql: Sql;

const uid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const U = { brkAdmin: uid(1), agent: uid(2), bOwner: uid(3) };
const A: Record<string, string> = {};
const O: Record<string, string> = {};
const V: Record<string, string> = {};

async function account(key: string, type: string, parent: string | null) {
  const [r] = await sql<{ id: string }[]>`
    insert into public.accounts (account_type, parent_account_id, name, slug)
    values (${type}, ${parent ? A[parent] : null}, ${key}, ${key}) returning id`;
  A[key] = r.id;
}

beforeAll(async () => {
  pg = await startLocalPostgres();
  sql = postgres(pg.url, { max: 4, onnotice: () => {} });
  await installAuthStub(sql);
  await migrateUp(sql, DIR);
  for (const [name, id] of Object.entries(U)) {
    await sql`insert into auth.users (id, email) values (${id}, ${`${name.toLowerCase()}@example.test`})`;
  }
  await account("brk-a", "brokerage", null);
  await account("team-a1", "team", "brk-a");
  await account("brk-b", "brokerage", null);
  for (const [u, key, role] of [
    [U.brkAdmin, "brk-a", "admin"],
    [U.agent, "team-a1", "member"],
    [U.bOwner, "brk-b", "owner"],
  ]) {
    await sql`insert into public.account_memberships (account_id, user_id, role, status, joined_at)
              values (${A[key]}, ${u}, ${role}, 'active', now())`;
  }
  for (const key of ["team-a1", "brk-b"]) {
    const [o] = await sql<{ id: string }[]>`
      insert into public.vendor_companies (account_id, account_path, name, kind)
      values (${A[key]}, '', ${`${key} Title`}, 'Title') returning id`;
    O[key] = o.id;
    const [v] = await sql<{ id: string }[]>`
      insert into public.vendors (account_id, account_path, category, contact_name, company_id)
      values (${A[key]}, '', 'Title', ${`${key} closer`}, ${o.id}) returning id`;
    V[key] = v.id;
  }
}, 180_000);

afterAll(async () => {
  await sql?.end();
  pg?.stop();
});

describe("vendor offices", () => {
  it("a second brokerage's offices are invisible", async () => {
    const seen = await asUser(
      sql,
      U.bOwner,
      (tx) => tx<{ id: string }[]>`select id from public.vendor_companies`,
    );
    expect(seen.map((r) => r.id)).toEqual([O["brk-b"]]);
  });

  it("a team member can add an office and a person in it", async () => {
    const rows = await asUser(sql, U.agent, async (tx) => {
      const [o] = await tx<{ id: string }[]>`
        insert into public.vendor_companies (account_id, account_path, name, kind)
        values (${A["team-a1"]}, '', 'Team Bank Midtown', 'Lender') returning id`;
      const [lo] = await tx<{ id: string }[]>`
        insert into public.vendors (account_id, account_path, category, contact_name, company_id, title)
        values (${A["team-a1"]}, '', 'Lender', 'Lead', ${o.id}, 'Loan officer') returning id`;
      await tx`insert into public.vendors (account_id, account_path, category, contact_name, company_id, works_with_id)
               values (${A["team-a1"]}, '', 'Lender', 'Helper', ${o.id}, ${lo.id})`;
      return tx`select id from public.vendors where works_with_id = ${lo.id}`;
    });
    expect(rows).toHaveLength(1);
  });

  it("nobody can add an office inside another brokerage", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.vendor_companies (account_id, account_path, name)
             values (${A["brk-b"]}, '', 'Sneaky')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("a person cannot be put in another account's office or work with another account's person", async () => {
    await expect(
      sql`update public.vendors set company_id = ${O["brk-b"]} where id = ${V["team-a1"]}`,
    ).rejects.toThrow(/another account/);
    await expect(
      sql`update public.vendors set works_with_id = ${V["brk-b"]} where id = ${V["team-a1"]}`,
    ).rejects.toThrow(/another account/);
    await expect(
      sql`update public.vendors set works_with_id = id where id = ${V["team-a1"]}`,
    ).rejects.toThrow(/themselves/);
  });

  it("offices and roles are archived, never deleted", async () => {
    await expect(
      sql`delete from public.vendor_companies where id = ${O["team-a1"]}`,
    ).rejects.toThrow();
  });
});

describe("vendor roles", () => {
  it("a plain member cannot change role sets; an admin can", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.vendor_roles (account_id, account_path, vendor_kind, name)
             values (${A["team-a1"]}, '', 'Lender', 'Runner')`,
      ),
    ).rejects.toThrow(/row-level security/);
    const made = await asUser(
      sql,
      U.brkAdmin,
      (tx) =>
        tx`insert into public.vendor_roles (account_id, account_path, vendor_kind, name)
           values (${A["brk-a"]}, '', 'Lender', 'Runner') returning id`,
    );
    expect(made).toHaveLength(1);
  });
});

describe("income settings (D-022)", () => {
  it("only owners and admins can save, and a second brokerage cannot see them", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.income_settings (account_id, account_path, default_buyer_percent)
             values (${A["team-a1"]}, '', 2.75)`,
      ),
    ).rejects.toThrow(/row-level security/);
    await asUser(
      sql,
      U.brkAdmin,
      (tx) =>
        tx`insert into public.income_settings (account_id, account_path, default_buyer_percent)
           values (${A["brk-a"]}, '', 3)`,
    );
    const seen = await asUser(
      sql,
      U.bOwner,
      (tx) => tx`select id from public.income_settings`,
    );
    expect(seen).toHaveLength(0);
  });
});
