"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormResult } from "@/lib/auth/forms";
import { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";
import {
  createSupabaseServerClient,
  getAuthUser,
} from "@/lib/auth/supabase-server";
import { getServerSql } from "@/lib/db/server";
import {
  AdminError,
  createAccount,
  createUser,
  retireTestUser,
  makeReturnToken,
  readReturnToken,
  requireAdminStaff,
  RETURN_COOKIE,
  returnToStaff,
  setSuspended,
  setMembershipRole,
  setTestPassword,
  startTestSignIn,
  updateAccount,
} from "./platform-admin";
import { OffboardingError, removeMembership } from "./offboarding";

/**
 * Server Actions for the owner's admin panel (/staff). The acting staff
 * member always comes from the verified session; platform-admin.ts checks
 * their staff role again on every call.
 */

const NEEDS_SETUP =
  "The admin panel needs DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY set in Vercel.";

async function context() {
  const sql = getServerSql();
  const admin = createSupabaseAdminClient();
  const user = await getAuthUser();
  if (!sql || !admin) throw new AdminError(NEEDS_SETUP);
  if (!user) throw new AdminError("Please sign in again.");
  return { sql, admin, user };
}

const field = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
};

async function run(fn: () => Promise<string | void>): Promise<FormResult> {
  try {
    const notice = await fn();
    revalidatePath("/staff", "layout");
    return { notice: notice || "Done." };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    throw err;
  }
}

async function siteOrigin(): Promise<string> {
  const pinned = process.env.LISTAPPS_SITE_URL;
  if (pinned) return new URL(pinned).origin;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function createAccountAction(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  return run(async () => {
    const { sql, user } = await context();
    await createAccount(sql, user.id, {
      name: field(form, "name"),
      accountType: field(form, "accountType"),
      parentId: field(form, "parentId") || null,
    });
    return `${field(form, "name")} created.`;
  });
}

export async function createUserAction(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  return run(async () => {
    const { sql, admin, user } = await context();
    const isTest = form.get("isTest") === "on";
    await createUser(sql, admin, user.id, {
      email: field(form, "email"),
      fullName: field(form, "fullName"),
      accountId: field(form, "accountId") || null,
      role: field(form, "role") || "member",
      isTest,
      password: isTest ? field(form, "password") || null : null,
    });
    return isTest
      ? `Test user ${field(form, "email")} created.`
      : `${field(form, "email")} created. Send them a password reset so they can set a password.`;
  });
}

export async function userAction(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const op = field(form, "op");
  const userId = field(form, "userId");
  if (op === "signin") {
    // Runs outside `run` because a successful sign-in redirects.
    let tokenHash: string;
    try {
      const { sql, admin, user } = await context();
      ({ tokenHash } = await startTestSignIn(sql, admin, user.id, userId));
      const jar = await cookies();
      jar.set(RETURN_COOKIE, makeReturnToken(user.id), {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: 8 * 3600,
      });
    } catch (err) {
      if (err instanceof AdminError) return { error: err.message };
      throw err;
    }
    const supabase = await createSupabaseServerClient();
    const { error } = supabase
      ? await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash })
      : { error: new Error("Sign-in is not configured.") };
    if (error) return { error: `Could not sign in: ${error.message}` };
    redirect("/pulse");
  }
  return run(async () => {
    const { sql, admin, user } = await context();
    switch (op) {
      case "reset": {
        await requireAdminStaff(sql, user.id);
        const email = field(form, "email");
        const supabase = await createSupabaseServerClient();
        if (!supabase) throw new AdminError(NEEDS_SETUP);
        const origin = await siteOrigin();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
        });
        if (error?.status === 429)
          throw new AdminError(
            "Supabase's free email limit was hit. Try again in an hour.",
          );
        if (error) throw new AdminError(error.message);
        return `Password reset email sent to ${email}.`;
      }
      case "password":
        await setTestPassword(
          sql,
          admin,
          user.id,
          userId,
          String(form.get("password") ?? ""),
        );
        return "Password set.";
      case "suspend":
        await setSuspended(sql, admin, user.id, userId, true);
        return "Suspended. They can no longer sign in; their records stay.";
      case "reactivate":
        await setSuspended(sql, admin, user.id, userId, false);
        return "Reactivated.";
      case "retire":
        await retireTestUser(sql, user.id, userId);
        return "Test user retired. They cannot sign in and no longer show here; their records stay.";
      default:
        throw new AdminError("Unknown action.");
    }
  });
}

/** From the test-user banner: sign back in as the staff member. */
export async function returnToStaffAction(): Promise<void> {
  const jar = await cookies();
  const staffId = readReturnToken(jar.get(RETURN_COOKIE)?.value);
  const sql = getServerSql();
  const admin = createSupabaseAdminClient();
  const user = await getAuthUser();
  const supabase = await createSupabaseServerClient();
  jar.delete(RETURN_COOKIE);
  if (!staffId || !sql || !admin || !user || !supabase) {
    await supabase?.auth.signOut();
    redirect("/sign-in");
  }
  const tokenHash = await returnToStaff(sql, admin, user.id, staffId);
  await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  redirect("/staff");
}

/** Staff account detail (AD-2): name, time zone, status, contact details. */
export async function updateAccountAction(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  return run(async () => {
    const { sql, user } = await context();
    await updateAccount(sql, user.id, field(form, "accountId"), {
      name: field(form, "name"),
      timezone: field(form, "timezone"),
      status: field(form, "status"),
      phone: field(form, "phone"),
      email: field(form, "email"),
      websiteUrl: field(form, "websiteUrl"),
    });
    return "Saved.";
  });
}

/** Staff account detail (AD-2): change a role, or remove someone through offboarding. */
export async function membershipAction(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  return run(async () => {
    const { sql, user } = await context();
    const membershipId = field(form, "membershipId");
    if (field(form, "op") === "remove") {
      await requireAdminStaff(sql, user.id);
      try {
        const r = await removeMembership(sql, {
          membershipId,
          actorUserId: user.id,
          reason: "Removed by ListApps staff",
          asStaff: true,
        });
        return r.transferIds.length
          ? "Removed. Their hand-off list is waiting in Settings, Hand-offs, for the person above them."
          : "Removed.";
      } catch (err) {
        if (err instanceof OffboardingError) throw new AdminError(err.message);
        if (err instanceof Error && /last owner/i.test(err.message))
          throw new AdminError(
            "This is the only owner. Make someone else an owner first.",
          );
        throw err;
      }
    }
    await setMembershipRole(sql, user.id, membershipId, {
      role: field(form, "role"),
      brokerOfRecord: form.get("brokerOfRecord") === "on",
    });
    return "Role saved.";
  });
}
