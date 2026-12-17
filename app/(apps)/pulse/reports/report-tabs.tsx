import { SubTabs } from "@/components/apps/sub-tabs";

/** The Pulse reports, one tab each. */
export function ReportTabs({ current }: { current: string }) {
  return (
    <SubTabs
      current={current}
      tabs={[
        { href: "/pulse/reports", label: "Agent activity" },
        { href: "/pulse/reports/sources", label: "Lead sources" },
      ]}
    />
  );
}
