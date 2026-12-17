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
 * Trakkt T8: the vendor directory and vendors on a deal, against the real
 * migrations. Proves the rules the vendor screens rely on: a second
 * brokerage's vendors and deal links are invisible, a team member can add a
 * vendor and put it on their own team's deal, nobody can write into another
 * brokerage, and the brokerage's vendors are visible to the teams below it.
 *
 * Tree (generic names): brk-a ── team-a1 ; brk-b (unrelated)
 */
const DIR = path.resolve(__dirname, "../../db/migrations");

let pg: LocalPostgres;
let sql: Sql;

const uid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const U = { brkAdmin: uid(1), agent: uid(2), bOwner: uid(3), sales: uid(4) };
const A: Record<string, string> = {};
const V: Record<string, string> = {};
const T: Record<string, string> = {};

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
  await sql`insert into public.platform_staff (user_id, staff_role) values (${U.sales}, 'sales')`;
  for (const key of ["brk-a", "team-a1", "brk-b"]) {
    const [v] = await sql<{ id: string }[]>`
      insert into public.vendors (account_id, category, company_name)
      values (${A[key]}, 'Title', ${`${key} Title`}) returning id`;
    V[key] = v.id;
    const [t] = await sql<{ id: string }[]>`
      insert into public.transactions (account_id, side) values (${A[key]}, 'buyer') returning id`;
    T[key] = t.id;
    await sql`insert into public.transaction_vendors (account_id, transaction_id, vendor_id, role)
              values (${A[key]}, ${t.id}, ${v.id}, 'Title')`;
  }
}, 180_000);

afterAll(async () => {
  await sql?.end();
  pg?.stop();
});

const ids = (rows: readonly { id: string }[]) => rows.map((r) => r.id).sort();

describe("vendor directory", () => {
  it("a second brokerage's vendors and deal links are invisible", async () => {
    const seen = await asUser(sql, U.bOwner, async (tx) => ({
      vendors: ids(await tx<{ id: string }[]>`select id from public.vendors`),
      links: (
        await tx<
          { transaction_id: string }[]
        >`select transaction_id from public.transaction_vendors`
      ).map((r) => r.transaction_id),
    }));
    expect(seen.vendors).toEqual([V["brk-b"]]);
    expect(seen.links).toEqual([T["brk-b"]]);
  });

  it("a team member sees their team's vendors, not the brokerage above or other brokerages", async () => {
    const seen = await asUser(sql, U.agent, async (tx) =>
      ids(await tx<{ id: string }[]>`select id from public.vendors`),
    );
    expect(seen).toEqual([V["team-a1"]]);
  });

  it("a brokerage admin sees its own and its teams' vendors", async () => {
    const seen = await asUser(sql, U.brkAdmin, async (tx) =>
      ids(await tx<{ id: string }[]>`select id from public.vendors`),
    );
    expect(seen).toEqual([V["brk-a"], V["team-a1"]].sort());
  });

  it("a team member can add a vendor and put it on their own team's deal", async () => {
    const linked = await asUser(sql, U.agent, async (tx) => {
      const [v] = await tx<{ id: string }[]>`
        insert into public.vendors (account_id, account_path, category, company_name)
        values (${A["team-a1"]}, '', 'Lender', 'Team Bank') returning id`;
      await tx`insert into public.transaction_vendors (account_id, account_path, transaction_id, vendor_id, role)
               values (${A["team-a1"]}, '', ${T["team-a1"]}, ${v.id}, 'Lender')`;
      return tx`select role from public.transaction_vendors where vendor_id = ${v.id}`;
    });
    expect(linked).toHaveLength(1);
  });

  it("nobody can add a vendor or a deal link inside another brokerage", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.vendors (account_id, account_path, category, company_name)
             values (${A["brk-b"]}, '', 'Title', 'Sneaky')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.transaction_vendors (account_id, account_path, transaction_id, vendor_id, role)
             values (${A["brk-b"]}, '', ${T["brk-b"]}, ${V["team-a1"]}, 'Title')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("removing a vendor from another brokerage's deal changes nothing", async () => {
    const removed = await asUser(
      sql,
      U.agent,
      (tx) =>
        tx`delete from public.transaction_vendors where transaction_id = ${T["brk-b"]} returning id`,
    );
    expect(removed).toHaveLength(0);
  });

  it("archiving is an update a member may make on their own team's vendor", async () => {
    const rows = await asUser(
      sql,
      U.agent,
      (tx) =>
        tx`update public.vendors set archived = true where id = ${V["team-a1"]} returning id`,
    );
    expect(rows).toHaveLength(1);
  });
});

describe("deal watchers", () => {
  it("a team member can watch their own team's deal; the other brokerage never sees it", async () => {
    const added = await asUser(sql, U.agent, async (tx) => {
      await tx`insert into public.transaction_watchers (account_id, account_path, transaction_id, user_id)
               values (${A["team-a1"]}, '', ${T["team-a1"]}, ${U.agent})`;
      return tx`select id from public.transaction_watchers where transaction_id = ${T["team-a1"]}`;
    });
    expect(added).toHaveLength(1);
    const seenByB = await asUser(
      sql,
      U.bOwner,
      (tx) =>
        tx`select id from public.transaction_watchers where transaction_id = ${T["team-a1"]}`,
    );
    expect(seenByB).toHaveLength(0);
  });

  it("nobody can add a watcher to another brokerage's deal", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.transaction_watchers (account_id, account_path, transaction_id, user_id)
             values (${A["brk-b"]}, '', ${T["brk-b"]}, ${U.agent})`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("deal tags", () => {
  it("a member can tag their team's deal with an existing tag but cannot create a new tag", async () => {
    const [tag] = await sql<{ id: string }[]>`
      insert into public.transaction_tags (account_id, name) values (${A["team-a1"]}, 'Cash') returning id`;
    const linked = await asUser(sql, U.agent, async (tx) => {
      await tx`insert into public.transaction_tag_links (account_id, account_path, transaction_id, tag_id)
               values (${A["team-a1"]}, '', ${T["team-a1"]}, ${tag.id})`;
      return tx`select id from public.transaction_tag_links where tag_id = ${tag.id}`;
    });
    expect(linked).toHaveLength(1);
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.transaction_tags (account_id, account_path, name)
             values (${A["team-a1"]}, '', 'Member tag')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("a brokerage admin can create a tag; another brokerage cannot tag its deals", async () => {
    const made = await asUser(
      sql,
      U.brkAdmin,
      (tx) =>
        tx`insert into public.transaction_tags (account_id, account_path, name)
           values (${A["team-a1"]}, '', 'Admin tag') returning id`,
    );
    expect(made).toHaveLength(1);
    const [tag] = await sql<{ id: string }[]>`
      insert into public.transaction_tags (account_id, name) values (${A["brk-b"]}, 'B tag') returning id`;
    await expect(
      asUser(
        sql,
        U.bOwner,
        (tx) =>
          tx`insert into public.transaction_tag_links (account_id, account_path, transaction_id, tag_id)
             values (${A["team-a1"]}, '', ${T["team-a1"]}, ${tag.id})`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
