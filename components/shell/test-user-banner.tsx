import { cookies } from "next/headers";
import { connection } from "next/server";
import { getAuthUser } from "@/lib/auth/supabase-server";
import { returnToStaffAction } from "@/lib/services/admin-actions";
import { RETURN_COOKIE } from "@/lib/services/platform-admin";

/**
 * Shown while a staff member is signed in as a test user, with the one
 * button that signs them back in as themselves.
 */
export async function TestUserBanner() {
  await connection();
  const jar = await cookies();
  if (!jar.get(RETURN_COOKIE)) return null;
  const user = await getAuthUser();
  if (!user) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-primary px-gutter py-2 text-sm text-primary-ink">
      <span>
        You are signed in as the test user <strong>{user.email}</strong>.
      </span>
      <form action={returnToStaffAction}>
        <button
          type="submit"
          className="rounded-control border border-current px-3 py-1 font-semibold"
        >
          Back to my account
        </button>
      </form>
    </div>
  );
}
