import { Suspense } from "react";
import { StaffConsoleNav } from "@/components/staff/staff-console-nav";
import { staffConsole } from "@/lib/services/staff-console";
import { LOG_ROLES } from "@/lib/services/staff-logs";

async function Nav() {
  const who = await staffConsole().catch(() => null);
  return who?.ok ? (
    <StaffConsoleNav showLogs={LOG_ROLES.includes(who.staff.staffRole)} />
  ) : null;
}

export default function StaffLayout({ children }: LayoutProps<"/staff">) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-gutter py-section md:flex-row md:gap-8 lg:px-8">
      <aside className="md:w-52 md:shrink-0">
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
