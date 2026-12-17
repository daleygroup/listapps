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
 * D-014: proves the Pulse (CRM) and Trakkt (transactions) security rules in
 * migration 0005 against a real Postgres with the real migrations.
 *
 * Tree used here (generic names; real ones live only in the seed file):
 *   brk-a (brokerage) ── team-a1, team-a2
 *   brk-b (brokerage, unrelated)
 */
const DIR = path.resolve(__dirname, "../../db/migrations");

let pg: LocalPostgres;
let sql: Sql;

const U = {
  brkAdmin: uid(1),
  teamOwner: uid(2),
  teamAdmin: uid(3),
  agent: uid(4),
  a2Agent: uid(5),
  bOwner: uid(6),
  staffOwner: uid(7),
  staffSales: uid(8),
  staffSalesAdmin: uid(9),
  staffSupport: uid(10),
};
const A: Record<string, string> = {};
/** Contact and transaction ids by the account key they belong to. */
const C: Record<string, string> = {};
const T: Record<string, string> = {};

function uid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const ids = (rows: readonly { id: string }[]) => rows.map((r) => r.id).sort();
const sorted = (...xs: string[]) => [...xs].sort();

async function createAccount(
  key: string,
  type: string,
  parentKey: string | null,
) {
  const [row] = await sql<{ id: string }[]>`
    insert into public.accounts (account_type, parent_account_id, name, slug)
    values (${type}, ${parentKey ? A[parentKey] : null}, ${key}, ${key})
    returning id`;
  A[key] = row.id;
}

async function addMember(userId: string, key: string, role: string) {
  await sql`insert into public.account_memberships (account_id, user_id, role, status, joined_at)
            values (${A[key]}, ${userId}, ${role}, 'active', now())`;
}

beforeAll(async () => {
  pg = await startLocalPostgres();
  sql = postgres(pg.url, { max: 4, onnotice: () => {} });
  await installAuthStub(sql);
  await migrateUp(sql, DIR);

  for (const [name, id] of Object.entries(U)) {
    await sql`insert into auth.users (id, email, raw_user_meta_data)
              values (${id}, ${`${name.toLowerCase()}@example.test`}, ${sql.json({ full_name: name })})`;
  }
  await createAccount("brk-a", "brokerage", null);
  await createAccount("team-a1", "team", "brk-a");
  await createAccount("team-a2", "team", "brk-a");
  await createAccount("brk-b", "brokerage", null);

  await addMember(U.brkAdmin, "brk-a", "admin");
  await addMember(U.teamOwner, "team-a1", "owner");
  await addMember(U.teamAdmin, "team-a1", "admin");
  await addMember(U.agent, "team-a1", "member");
  await addMember(U.a2Agent, "team-a2", "member");
  await addMember(U.bOwner, "brk-b", "owner");

  await sql`insert into public.platform_staff (user_id, staff_role, can_elevate_impersonation) values
    (${U.staffOwner}, 'owner', true),
    (${U.staffSales}, 'sales', false),
    (${U.staffSalesAdmin}, 'sales_admin', false),
    (${U.staffSupport}, 'support', true)`;

  // One contact and one deal in every account, written with server privileges.
  for (const key of ["brk-a", "team-a1", "team-a2", "brk-b"]) {
    const [c] = await sql<{ id: string }[]>`
      insert into public.contacts (account_id, first_name, last_name, email, owner_user_id)
      values (${A[key]}, 'Contact', ${key}, ${`${key}@client.test`},
              ${key === "brk-b" ? U.bOwner : U.teamOwner}) returning id`;
    C[key] = c.id;
    const [t] = await sql<{ id: string }[]>`
      insert into public.transactions (account_id, side, address_line1, sale_price, gci)
      values (${A[key]}, 'buyer', ${`1 ${key} St`}, 300000, 9000) returning id`;
    T[key] = t.id;
    await sql`insert into public.commission_lines (account_id, transaction_id, payee_kind, amount)
              values (${A[key]}, ${t.id}, 'agent', 6000)`;
  }
}, 180_000);

afterAll(async () => {
  await sql?.end();
  pg?.stop();
});

async function visibleContacts(userId: string): Promise<string[]> {
  return asUser(sql, userId, async (tx) =>
    ids(await tx<{ id: string }[]>`select id from public.contacts`),
  );
}
async function visibleDeals(userId: string): Promise<string[]> {
  return asUser(sql, userId, async (tx) =>
    ids(await tx<{ id: string }[]>`select id from public.transactions`),
  );
}

describe("tenant isolation", () => {
  it("a second brokerage's contacts and deals are invisible", async () => {
    expect(await visibleContacts(U.bOwner)).toEqual([C["brk-b"]]);
    expect(await visibleDeals(U.bOwner)).toEqual([T["brk-b"]]);
    expect(await visibleContacts(U.agent)).not.toContain(C["brk-b"]);
    expect(await visibleDeals(U.brkAdmin)).not.toContain(T["brk-b"]);
  });

  it("authority flows down the tree, never up or sideways", async () => {
    // Brokerage admin sees the brokerage and both teams beneath it.
    expect(await visibleContacts(U.brkAdmin)).toEqual(
      sorted(C["brk-a"], C["team-a1"], C["team-a2"]),
    );
    // A team member sees only their own team: not the brokerage above,
    // not the sibling team beside.
    // D-018: plain members do not see contacts they do not own (seed contacts are owned by the team owner).
    expect(await visibleContacts(U.agent)).toEqual([]);
    expect(await visibleDeals(U.agent)).toEqual([T["team-a1"]]);
    expect(await visibleContacts(U.a2Agent)).toEqual([]);
    expect(await visibleContacts(U.teamOwner)).toEqual(
      sorted(C["team-a1"], C["team-a2"], C["brk-a"]),
    );
  });

  it("refuses writes into an account the person does not belong to", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.contacts (account_id, first_name) values (${A["brk-b"]}, 'Sneaky')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.transactions (account_id, side) values (${A["team-a2"]}, 'buyer')`,
      ),
    ).rejects.toThrow(/row-level security/);
    // An update aimed at another brokerage's deal touches nothing.
    const changed = await asUser(
      sql,
      U.agent,
      async (tx) =>
        tx`update public.transactions set gci = 1 where id = ${T["brk-b"]} returning id`,
    );
    expect(changed).toHaveLength(0);
  });

  it("anonymous visitors read nothing", async () => {
    const rows = await sql.begin(async (tx) => {
      await tx.unsafe("set local role anon");
      return tx`select id from public.contacts union all select id from public.transactions`;
    });
    expect(rows).toHaveLength(0);
  });
});

describe("permissions inside an account", () => {
  it("members work deals but cannot change setup or commissions", async () => {
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.pipeline_stages (account_id, name) values (${A["team-a1"]}, 'Member stage')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asUser(
        sql,
        U.agent,
        (tx) =>
          tx`insert into public.commission_lines (account_id, transaction_id, payee_kind, amount)
           values (${A["team-a1"]}, ${T["team-a1"]}, 'agent', 99999)`,
      ),
    ).rejects.toThrow(/row-level security/);
    // But a member can add a task to their team's deal.
    const task = await asUser(
      sql,
      U.agent,
      (tx) =>
        tx`insert into public.tasks (account_id, transaction_id, name)
         values (${A["team-a1"]}, ${T["team-a1"]}, 'Order inspection') returning id`,
    );
    expect(task).toHaveLength(1);
  });

  it("team owners can change setup and commissions", async () => {
    const rows = await asUser(sql, U.teamOwner, async (tx) => {
      await tx`insert into public.pipeline_stages (account_id, name) values (${A["team-a1"]}, 'Owner stage')`;
      return tx`insert into public.commission_lines (account_id, transaction_id, payee_kind, amount)
                values (${A["team-a1"]}, ${T["team-a1"]}, 'team', 3000) returning id`;
    });
    expect(rows).toHaveLength(1);
  });

  it("calls are written only by the phone service, never by a signed-in person", async () => {
    await expect(
      asUser(
        sql,
        U.teamOwner,
        (tx) =>
          tx`insert into public.calls (account_id, direction) values (${A["team-a1"]}, 'inbound')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("nothing is deleted", () => {
  it("contacts and deals cannot be deleted, even by an owner", async () => {
    // There is no delete policy, so a signed-in owner's delete removes nothing.
    const removed = await asUser(sql, U.teamOwner, async (tx) => [
      ...(await tx`delete from public.contacts where id = ${C["team-a1"]} returning id`),
      ...(await tx`delete from public.transactions where id = ${T["team-a1"]} returning id`),
    ]);
    expect(removed).toHaveLength(0);
  });

  it("even server-privileged code is refused by the database", async () => {
    for (const q of [
      sql`delete from public.contacts where id = ${C["team-a1"]}`,
      sql`delete from public.transactions where id = ${T["team-a1"]}`,
    ]) {
      await expect(q).rejects.toThrow(/never deleted/);
    }
  });
});

describe("closed deals lock", () => {
  it("locks on close; members are refused afterwards, admins may still correct it", async () => {
    await asUser(sql, U.teamAdmin, async (tx) => {
      const [closed] = await tx<{ locked_at: Date | null }[]>`
        update public.transactions set status = 'closed', closed_date = current_date
        where id = ${T["team-a1"]} returning locked_at`;
      expect(closed.locked_at).not.toBeNull();

      // The admin (has trakkt.configure) can still correct a closed deal.
      const fixed = await tx`update public.transactions set gci = 9100
                             where id = ${T["team-a1"]} returning id`;
      expect(fixed).toHaveLength(1);

      // A plain member on the same team cannot.
      await tx`select set_config('request.jwt.claim.sub', ${U.agent}, true)`;
      await expect(
        tx.savepoint(
          (sp) =>
            sp`update public.transactions set gci = 1 where id = ${T["team-a1"]}`,
        ),
      ).rejects.toThrow(/locked after closing/);
    });
  });
});

describe("ListApps staff", () => {
  it("support and owner staff can read deals (for assisted support)", async () => {
    expect(await visibleDeals(U.staffSupport)).toHaveLength(4);
    expect(await visibleDeals(U.staffOwner)).toHaveLength(4);
  });

  // CLAUDE.md section 4: "sales must not be able to read customer contacts or
  // listing content." Closed by migration 0007 (D-015).
  it("sales staff cannot read customer contacts, deals or commissions", async () => {
    for (const who of [U.staffSales, U.staffSalesAdmin]) {
      const n = await asUser(sql, who, async (tx) => {
        const [{ count }] = await tx<{ count: number }[]>`
          select (select count(*) from public.contacts)
               + (select count(*) from public.transactions)
               + (select count(*) from public.commission_lines) as count`;
        return Number(count);
      });
      expect(n).toBe(0);
    }
  });
});

describe("D-015 contact owners and deal documents", () => {
  it("a contact created by a person is owned by them, and an owner is required", async () => {
    const owner = await asUser(sql, U.agent, async (tx) => {
      const [r] = await tx<
        { owner_user_id: string; acquisition_class: string }[]
      >`
        insert into public.contacts (account_id, first_name) values (${A["team-a1"]}, 'Mine')
        returning owner_user_id, acquisition_class`;
      return r;
    });
    expect(owner.owner_user_id).toBe(U.agent);
    expect(owner.acquisition_class).toBe("agent_imported");
    await expect(
      sql`insert into public.contacts (account_id, first_name) values (${A["team-a1"]}, 'Nobody')`,
    ).rejects.toThrow(/owner_user_id/);
  });

  it("only the uploader or an admin can delete a deal document, and it is logged", async () => {
    const [doc] = await sql<{ id: string }[]>`
      insert into public.transaction_documents
        (account_id, transaction_id, file_name, storage_path, uploaded_by_user_id)
      values (${A["team-a1"]}, ${T["team-a1"]}, 'a.pdf', ${`${T["team-a1"]}/a.pdf`}, ${U.teamOwner})
      returning id`;
    const deleted = (who: string) =>
      asUser(
        sql,
        who,
        async (tx) =>
          (
            await tx`delete from public.transaction_documents where id = ${doc.id} returning id`
          ).length,
      );
    expect(await deleted(U.agent)).toBe(0);
    // asUser rolls back, so the log row is counted inside the same
    // transaction, with server privileges, right after the admin's delete.
    const result = await asUser(sql, U.teamAdmin, async (tx) => {
      const removed = (
        await tx`delete from public.transaction_documents where id = ${doc.id} returning id`
      ).length;
      await tx.unsafe("reset role");
      const [{ n }] = await tx<{ n: number }[]>`
        select count(*)::int as n from public.audit_logs
        where action = 'transaction_document.deleted' and target_id = ${doc.id}`;
      return { removed, logged: n };
    });
    expect(result).toEqual({ removed: 1, logged: 1 });
  });
});
