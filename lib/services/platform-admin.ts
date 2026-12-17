import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import type { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";

/**
 * The ListApps owner's admin panel: teams, people, password resets, and test
 * logins. Only active `platform_staff` with the `owner` or `superadmin` role
 * may use any of it, checked here on every call (never trusted from a form).
 *
 * Rules kept from CLAUDE.md:
 *  - Real people are never deleted. "Remove" suspends the login and keeps
 *    their records. Only test users (made here, marked as tests) can be
 *    deleted, and only when nothing else points at them.
 *  - Staff never sign in as a real person. Real people are viewed through
 *    the logged, view-only "view as" session. Signing in as someone is for
 *    test users only, and every time is written to the audit log.
 *  - "Test user" is read only from `app_metadata`, which only the server
 *    can write. `user_metadata` is editable by the person themselves.
 */

type Admin = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

export class AdminError extends Error {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CREATABLE_TYPES = ["brokerage", "team"] as const;
export const MEMBER_ROLES = ["owner", "admin", "member"] as const;

export async function requireAdminStaff(
  sql: Sql,
  userId: string,
): Promise<void> {
  const [row] = await sql<{ ok: boolean }[]>`
    select true as ok from public.platform_staff
    where user_id = ${userId} and active and staff_role in ('owner', 'superadmin')`;
  if (!row) throw new AdminError("Only the ListApps owner can do this.");
}

/** Runs privileged work with the staff member recorded as the actor. */
async function asStaff<T>(
  sql: Sql,
  staffId: string,
  fn: (tx: TransactionSql) => Promise<T>,
): Promise<T> {
  return (await sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claim.sub', ${staffId}, true)`;
    return fn(tx);
  })) as T;
}

async function audit(
  tx: TransactionSql,
  input: {
    accountId: string;
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    after?: Record<string, unknown>;
  },
) {
  await tx`
    insert into public.audit_logs (account_id, account_path, actor_user_id, action, target_type, target_id, after)
    select a.id, a.path, ${input.actorId}, ${input.action}, ${input.targetType}, ${input.targetId},
           ${input.after ? tx.json(input.after as never) : null}
    from public.accounts a where a.id = ${input.accountId}`;
}

// ---------------------------------------------------------------- reading

export interface AdminAccount {
  id: string;
  name: string;
  accountType: string;
  status: string;
  parentName: string | null;
  members: number;
}

export async function listAccounts(sql: Sql): Promise<AdminAccount[]> {
  return sql<AdminAccount[]>`
    select a.id, a.name, a.account_type as "accountType", a.status,
           p.name as "parentName",
           (select count(*)::int from public.account_memberships m
             where m.account_id = a.id and m.status = 'active') as members
    from public.accounts a
    left join public.accounts p on p.id = a.parent_account_id
    where a.account_type <> 'individual'
    order by a.path`;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  status: string;
  isTest: boolean;
  staffRole: string | null;
  lastSignInAt: Date | null;
  teams: string | null;
}

export async function listUsers(sql: Sql): Promise<AdminUser[]> {
  return sql<AdminUser[]>`
    select u.id, u.email::text as email, u.full_name as "fullName", u.status,
           coalesce((au.raw_app_meta_data ->> 'listapps_test')::boolean, false) as "isTest",
           s.staff_role as "staffRole",
           au.last_sign_in_at as "lastSignInAt",
           (select string_agg(a.name || ' (' || m.role || ')', ', ' order by a.name)
              from public.account_memberships m
              join public.accounts a on a.id = m.account_id
             where m.user_id = u.id and m.status = 'active'
               and a.account_type <> 'individual') as teams
    from public.users u
    join auth.users au on au.id = u.id
    left join public.platform_staff s on s.user_id = u.id and s.active
    where not coalesce((au.raw_app_meta_data ->> 'listapps_retired')::boolean, false)
    order by u.email`;
}

// ---------------------------------------------------------------- teams

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "account"}-${suffix}`;
}

export async function createAccount(
  sql: Sql,
  staffId: string,
  input: { name: string; accountType: string; parentId: string | null },
): Promise<string> {
  await requireAdminStaff(sql, staffId);
  const name = input.name.trim();
  if (!name || name.length > 120) throw new AdminError("Enter a name.");
  if (!(CREATABLE_TYPES as readonly string[]).includes(input.accountType))
    throw new AdminError("Pick brokerage or team.");
  if (input.accountType === "team" && !input.parentId)
    throw new AdminError("A team has to sit under a brokerage.");
  return asStaff(sql, staffId, async (tx) => {
    try {
      const [row] = await tx<{ id: string }[]>`
        insert into public.accounts (account_type, name, slug, parent_account_id, created_by_user_id)
        values (${input.accountType}, ${name}, ${slugify(name)}, ${input.parentId}, ${staffId})
        returning id`;
      await audit(tx, {
        accountId: row.id,
        actorId: staffId,
        action: "admin.account_created",
        targetType: "account",
        targetId: row.id,
        after: { name, accountType: input.accountType },
      });
      return row.id;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/cannot sit under/.test(msg))
        throw new AdminError(
          "That combination is not allowed. A team goes under a brokerage; a brokerage goes at the top.",
        );
      throw err;
    }
  });
}

// ---------------------------------------------------------------- people

export async function createUser(
  sql: Sql,
  admin: Admin,
  staffId: string,
  input: {
    email: string;
    fullName: string;
    accountId: string | null;
    role: string;
    isTest: boolean;
    password: string | null;
  },
): Promise<string> {
  await requireAdminStaff(sql, staffId);
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email))
    throw new AdminError("Enter a full email address.");
  const fullName = input.fullName.trim();
  if (!fullName) throw new AdminError("Enter their name.");
  if (!(MEMBER_ROLES as readonly string[]).includes(input.role))
    throw new AdminError("Pick owner, admin or member.");
  if (input.password && !input.isTest)
    throw new AdminError(
      "Passwords can only be set for test users. Real people set their own.",
    );
  if (input.password && input.password.length < 8)
    throw new AdminError("Use at least 8 characters for the password.");

  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    password: input.password ?? undefined,
    user_metadata: { full_name: fullName },
    // app_metadata, never user_metadata: people can edit their own
    // user_metadata from the browser, so a real person could otherwise mark
    // themselves as a test user (deletable, sign-in-as-able).
    app_metadata: { listapps_test: input.isTest },
  });
  if (error || !data.user) {
    if (/already/i.test(error?.message ?? ""))
      throw new AdminError("Someone already uses that email address.");
    throw new AdminError(error?.message ?? "Could not create the login.");
  }
  const userId = data.user.id;

  await asStaff(sql, staffId, async (tx) => {
    if (input.accountId) {
      await tx`
        insert into public.account_memberships (account_id, account_path, user_id, role, status, joined_at, invited_by_user_id)
        select a.id, a.path, ${userId}, ${input.role}, 'active', now(), ${staffId}
        from public.accounts a where a.id = ${input.accountId}`;
    }
    const [home] = await tx<{ id: string }[]>`
      select account_id as id from public.account_memberships
      where user_id = ${userId} order by created_at limit 1`;
    if (home)
      await audit(tx, {
        accountId: input.accountId ?? home.id,
        actorId: staffId,
        action: "admin.user_created",
        targetType: "user",
        targetId: userId,
        after: { email, isTest: input.isTest, role: input.role },
      });
  });
  return userId;
}

async function getTarget(sql: Sql, userId: string) {
  const [row] = await sql<
    {
      id: string;
      email: string;
      isTest: boolean;
      isStaff: boolean;
      home: string;
    }[]
  >`
    select u.id, u.email::text as email,
           coalesce((au.raw_app_meta_data ->> 'listapps_test')::boolean, false) as "isTest",
           exists (select 1 from public.platform_staff s where s.user_id = u.id) as "isStaff",
           (select m.account_id from public.account_memberships m
              join public.accounts a on a.id = m.account_id
             where m.user_id = u.id
             order by (a.account_type = 'individual'), m.created_at limit 1) as home
    from public.users u join auth.users au on au.id = u.id
    where u.id = ${userId}`;
  if (!row) throw new AdminError("That person was not found.");
  return row;
}

export async function setTestPassword(
  sql: Sql,
  admin: Admin,
  staffId: string,
  userId: string,
  password: string,
): Promise<void> {
  await requireAdminStaff(sql, staffId);
  const target = await getTarget(sql, userId);
  if (!target.isTest)
    throw new AdminError(
      "Only test users get a password set here. Send real people a reset email.",
    );
  if (password.length < 8)
    throw new AdminError("Use at least 8 characters for the password.");
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) throw new AdminError(error.message);
}

export async function setSuspended(
  sql: Sql,
  admin: Admin,
  staffId: string,
  userId: string,
  suspended: boolean,
): Promise<void> {
  await requireAdminStaff(sql, staffId);
  if (userId === staffId) throw new AdminError("You cannot suspend yourself.");
  const target = await getTarget(sql, userId);
  if (target.isStaff)
    throw new AdminError("Remove their staff role before suspending them.");
  const { error } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: suspended ? "876000h" : "none",
  });
  if (error) throw new AdminError(error.message);
  await asStaff(sql, staffId, async (tx) => {
    await tx`update public.users set status = ${suspended ? "suspended" : "active"} where id = ${userId}`;
    await audit(tx, {
      accountId: target.home,
      actorId: staffId,
      action: suspended ? "admin.user_suspended" : "admin.user_reactivated",
      targetType: "user",
      targetId: userId,
    });
  });
}

/**
 * Retires a test user (D-017, approved 2026-12-16). Nothing is deleted:
 * the login is blocked and its sessions ended, the person is marked
 * retired where only the server can write, team memberships are marked
 * removed, their personal account is closed, and they drop off the people
 * list. All in one transaction: if any step is refused, nothing changes.
 */
export async function retireTestUser(
  sql: Sql,
  staffId: string,
  userId: string,
): Promise<void> {
  await requireAdminStaff(sql, staffId);
  if (userId === staffId) throw new AdminError("You cannot retire yourself.");
  const target = await getTarget(sql, userId);
  if (!target.isTest)
    throw new AdminError(
      "Real people are never retired here. Suspend them instead; their records stay.",
    );
  if (target.isStaff)
    throw new AdminError("Remove their staff role before retiring them.");
  try {
    await asStaff(sql, staffId, async (tx) => {
      await tx`
        update public.account_memberships m set status = 'removed'
        from public.accounts a
        where a.id = m.account_id and m.user_id = ${userId}
          and m.status <> 'removed' and a.account_type <> 'individual'`;
      await tx`
        update public.accounts a set status = 'closed'
        where a.account_type = 'individual' and a.status <> 'closed'
          and exists (select 1 from public.account_memberships m
                      where m.account_id = a.id and m.user_id = ${userId})`;
      await tx`update public.users set status = 'suspended' where id = ${userId}`;
      await tx`
        update auth.users
        set banned_until = now() + interval '100 years',
            raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                                || '{"listapps_retired": true}'::jsonb
        where id = ${userId}`;
      await tx`delete from auth.sessions where user_id = ${userId}`;
      await audit(tx, {
        accountId: target.home,
        actorId: staffId,
        action: "admin.test_user_retired",
        targetType: "user",
        targetId: userId,
        after: { email: target.email },
      });
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/last owner/.test(message))
      throw new AdminError(
        "This test user is the only owner of a team. Make someone else an owner first.",
      );
    throw err;
  }
}

// ---------------------------------------------------------------- sign in as a test user

export const RETURN_COOKIE = "la_staff_return";
const RETURN_HOURS = 8;

function sign(value: string): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!key) throw new AdminError("The Supabase secret key is not set.");
  return createHmac("sha256", key).update(value).digest("base64url");
}

/** A signed "come back to this staff member" token. */
export function makeReturnToken(staffId: string, now = Date.now()): string {
  const body = `${staffId}.${now + RETURN_HOURS * 3600_000}`;
  return `${body}.${sign(body)}`;
}

/** The staff id inside a valid, unexpired return token, else null. */
export function readReturnToken(
  token: string | undefined,
  now = Date.now(),
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [staffId, expires, sig] = parts;
  const expected = sign(`${staffId}.${expires}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expires) < now) return null;
  return staffId;
}

/**
 * Checks and logs a staff member signing in as a test user, then returns
 * the one-time token that signs the browser in as them.
 */
export async function startTestSignIn(
  sql: Sql,
  admin: Admin,
  staffId: string,
  userId: string,
): Promise<{ tokenHash: string; email: string }> {
  await requireAdminStaff(sql, staffId);
  const target = await getTarget(sql, userId);
  if (!target.isTest || target.isStaff)
    throw new AdminError(
      "You can only sign in as test users. Use View as for real people; it is logged and view-only.",
    );
  const tokenHash = await oneTimeToken(admin, target.email);
  await asStaff(sql, staffId, (tx) =>
    audit(tx, {
      accountId: target.home,
      actorId: staffId,
      action: "admin.signed_in_as_test_user",
      targetType: "user",
      targetId: userId,
    }),
  );
  return { tokenHash, email: target.email };
}

/** The one-time token that signs the browser back in as the staff member. */
export async function returnToStaff(
  sql: Sql,
  admin: Admin,
  currentUserId: string,
  staffId: string,
): Promise<string> {
  const current = await getTarget(sql, currentUserId);
  if (!current.isTest)
    throw new AdminError("You are not signed in as a test user.");
  await requireAdminStaff(sql, staffId);
  const staff = await getTarget(sql, staffId);
  return oneTimeToken(admin, staff.email);
}

async function oneTimeToken(admin: Admin, email: string): Promise<string> {
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const hash = data?.properties?.hashed_token;
  if (error || !hash)
    throw new AdminError(error?.message ?? "Could not create the sign-in.");
  return hash;
}

// ---------------------------------------------------------------- staff console (AD-1, AD-2)

export const ACCOUNT_STATUSES = ["active", "suspended", "closed"] as const;

export interface TreeAccount {
  id: string;
  name: string;
  accountType: string;
  status: string;
  parentId: string | null;
  depth: number;
  timezone: string;
  members: number;
}

/** Every account except personal ones, in tree order (parents before children). */
export async function listAccountTree(sql: Sql): Promise<TreeAccount[]> {
  return sql<TreeAccount[]>`
    select a.id, a.name, a.account_type as "accountType", a.status,
           a.parent_account_id as "parentId",
           extensions.nlevel(a.path) - 1 as depth,
           a.timezone,
           (select count(*)::int from public.account_memberships m
             where m.account_id = a.id and m.status = 'active') as members
    from public.accounts a
    where a.account_type <> 'individual'
    order by a.path`;
}

export interface AccountDetail {
  id: string;
  name: string;
  accountType: string;
  status: string;
  timezone: string;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
  createdAt: Date;
  above: { id: string; name: string; accountType: string }[];
  below: { id: string; name: string; accountType: string; status: string }[];
}

export interface AccountPerson {
  membershipId: string;
  userId: string | null;
  name: string | null;
  email: string;
  role: string;
  brokerOfRecord: boolean;
  status: string;
  joinedAt: Date | null;
}

export async function getAccountDetail(
  sql: Sql,
  id: string,
): Promise<{ account: AccountDetail; people: AccountPerson[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [a] = await sql<Omit<AccountDetail, "above" | "below">[]>`
    select id, name, account_type as "accountType", status, timezone, phone,
           email::text as email, website_url as "websiteUrl", created_at as "createdAt"
    from public.accounts where id = ${id}`;
  if (!a) return null;
  const [above, below, people] = await Promise.all([
    sql<AccountDetail["above"]>`
      select p.id, p.name, p.account_type as "accountType"
      from public.accounts t join public.accounts p on p.path operator(extensions.@>) t.path and p.id <> t.id
      where t.id = ${id} order by extensions.nlevel(p.path)`,
    sql<AccountDetail["below"]>`
      select id, name, account_type as "accountType", status
      from public.accounts where parent_account_id = ${id} order by name`,
    sql<AccountPerson[]>`
      select m.id as "membershipId", m.user_id as "userId", u.full_name as name,
             coalesce(u.email::text, m.invited_email::text) as email, m.role,
             m.is_broker_of_record as "brokerOfRecord", m.status, m.joined_at as "joinedAt"
      from public.account_memberships m
      left join public.users u on u.id = m.user_id
      where m.account_id = ${id} and m.status <> 'removed'
      order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,
               coalesce(u.full_name, m.invited_email::text)`,
  ]);
  return { account: { ...a, above, below }, people };
}

function validTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone.includes("/") || zone === "UTC";
  } catch {
    return false;
  }
}

/** Name, time zone, status and contact details. Type and position stay with proposal 012. */
export async function updateAccount(
  sql: Sql,
  staffId: string,
  id: string,
  input: {
    name: string;
    timezone: string;
    status: string;
    phone: string;
    email: string;
    websiteUrl: string;
  },
): Promise<void> {
  await requireAdminStaff(sql, staffId);
  const name = input.name.trim();
  if (!name || name.length > 120) throw new AdminError("Enter a name.");
  if (!validTimeZone(input.timezone))
    throw new AdminError("Pick a time zone from the list.");
  if (!(ACCOUNT_STATUSES as readonly string[]).includes(input.status))
    throw new AdminError("Pick a status.");
  const email = input.email.trim().toLowerCase();
  if (email && !EMAIL_RE.test(email))
    throw new AdminError("That email does not look right.");
  const site = input.websiteUrl.trim();
  if (site && !/^https?:\/\/\S+\.\S+$/i.test(site))
    throw new AdminError("Start the website with https://");
  await asStaff(sql, staffId, async (tx) => {
    const [before] = await tx<Record<string, unknown>[]>`
      select name, timezone, status, phone, email::text as email, website_url
      from public.accounts where id = ${id} for update`;
    if (!before) throw new AdminError("That account no longer exists.");
    const after = {
      name,
      timezone: input.timezone,
      status: input.status,
      phone: input.phone.trim() || null,
      email: email || null,
      website_url: site || null,
    };
    await tx`
      update public.accounts set name = ${after.name}, timezone = ${after.timezone},
        status = ${after.status}, phone = ${after.phone}, email = ${after.email},
        website_url = ${after.website_url}
      where id = ${id}`;
    const changed = Object.fromEntries(
      Object.entries(after).filter(([k, v]) => (before[k] ?? null) !== v),
    );
    if (Object.keys(changed).length)
      await audit(tx, {
        accountId: id,
        actorId: staffId,
        action: "staff.account.updated",
        targetType: "account",
        targetId: id,
        after: changed,
      });
  });
}

/** Role and broker-of-record flag. The database keeps at least one owner and audits it. */
export async function setMembershipRole(
  sql: Sql,
  staffId: string,
  membershipId: string,
  input: { role: string; brokerOfRecord: boolean },
): Promise<void> {
  await requireAdminStaff(sql, staffId);
  if (!(MEMBER_ROLES as readonly string[]).includes(input.role))
    throw new AdminError("Pick Owner, Admin or Member.");
  await asStaff(sql, staffId, async (tx) => {
    try {
      const done = await tx`
        update public.account_memberships
        set role = ${input.role}, is_broker_of_record = ${input.brokerOfRecord}
        where id = ${membershipId} and status <> 'removed'`;
      if (done.count !== 1)
        throw new AdminError("That person is no longer here.");
    } catch (err) {
      if (err instanceof Error && /last owner/i.test(err.message))
        throw new AdminError(
          "This is the only owner. Make someone else an owner first.",
        );
      throw err;
    }
  });
}
