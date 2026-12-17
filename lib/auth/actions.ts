"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase-server";
import {
  parseEmail,
  parseNewPassword,
  parseSignIn,
  RESET_SENT,
  SIGN_IN_FAILED,
  type FormResult,
} from "./forms";
import { DEFAULT_AFTER_SIGN_IN, safeNextPath, SIGN_IN_PATH } from "./routes";

const EMAIL_LIMIT =
  "Too many emails were sent in the last hour. Wait an hour and try once, or sign in with your password.";

function isRateLimited(error: { status?: number; code?: string } | null) {
  return !!error && (error.status === 429 || /rate/i.test(error.code ?? ""));
}

const NOT_CONFIGURED: FormResult = {
  error: "Sign-in is not set up yet on this copy of ListApps.",
};

/**
 * The site origin for links Supabase emails or redirects to. Supabase only
 * honours redirect URLs on the project's allow list, so a forged Host header
 * cannot send people elsewhere; LISTAPPS_SITE_URL pins it when set.
 */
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

export async function signInWithPassword(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const parsed = parseSignIn(form);
  if (!parsed.ok) return { error: parsed.error };
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.email,
    password: parsed.password,
  });
  if (error) return { error: SIGN_IN_FAILED };
  redirect(safeNextPath(form.get("next")?.toString()));
}

export async function signInWithGoogle(form: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(SIGN_IN_PATH);
  const next = safeNextPath(form.get("next")?.toString());
  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Basic scope only (email, profile). Gmail scopes are out of scope until
    // Joseph funds the CASA assessment (CLAUDE.md section 12b).
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error || !data.url) redirect(`${SIGN_IN_PATH}?error=google`);
  redirect(data.url);
}

export async function requestPasswordReset(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const email = parseEmail(form);
  if (!email) return { error: "Enter the email you sign in with." };
  const origin = await siteOrigin();
  // Same answer whether or not the address has an account, so the form
  // cannot be used to find accounts. A rate limit is shown: it reveals nothing.
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });
  if (isRateLimited(error)) return { error: EMAIL_LIMIT };
  return { notice: RESET_SENT };
}

export async function setNewPassword(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return {
      error: "Your reset link has expired. Request a new one.",
    };
  }
  const parsed = parseNewPassword(form);
  if (!parsed.ok) return { error: parsed.error };
  const { error } = await supabase.auth.updateUser({
    password: parsed.password,
  });
  if (error) return { error: "That password could not be saved. Try another." };
  redirect(safeNextPath(null));
}

export async function requestSignInLink(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const email = parseEmail(form);
  if (!email) return { error: "Enter your email." };
  const next = safeNextPath(
    form.get("next")?.toString() || DEFAULT_AFTER_SIGN_IN,
  );
  const origin = await siteOrigin();
  // Same answer whether or not the address is known, so the form cannot be
  // used to find accounts. A new address gets a sign-in but sees nothing
  // until an admin adds a membership (RLS).
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  // A rate limit says nothing about whether the address exists, so show it.
  if (isRateLimited(error)) return { error: EMAIL_LIMIT };
  return {
    notice:
      "Check your email for a sign-in link. If it shows a code, enter it below.",
  };
}

/** Signs in with the code from the sign-in email. */
export async function verifySignInCode(
  _prev: FormResult,
  form: FormData,
): Promise<FormResult> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const email = parseEmail(form);
  const token = (form.get("code")?.toString() ?? "").replace(/\s+/g, "");
  if (!email) return { error: "Enter your email." };
  if (!/^\d{6,10}$/.test(token)) {
    return { error: "Enter the code from the email." };
  }
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "email",
  });
  if (error) {
    return { error: "That code is wrong or expired. Request a new one." };
  }
  redirect(safeNextPath(form.get("next")?.toString() || DEFAULT_AFTER_SIGN_IN));
}
