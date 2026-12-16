import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { getCurrentShellView } from "@/lib/services/current-shell";
import { ShellHeader } from "./app-shell";

/**
 * The header for whoever is signed in. Decided per request, so a build made
 * without sign-in settings never bakes sample data into a real deployment.
 * ListApps staff also get the Staff menu.
 */
export async function CurrentShellHeader() {
  await connection();
  const [view, isStaff] = await Promise.all([getCurrentShellView(), staff()]);
  return <ShellHeader view={view} isStaff={isStaff} />;
}

async function staff(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return false;
  const { data } = await supabase
    .from("platform_staff")
    .select("id")
    .eq("user_id", auth.user.id)
    .eq("active", true)
    .maybeSingle();
  return !!data;
}
