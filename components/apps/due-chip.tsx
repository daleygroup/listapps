import { dueState } from "@/lib/due";
import { shortDate } from "@/lib/format";

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});

/**
 * A due date with its urgency color (D-UX-21): Late, Today (pulses),
 * Tomorrow, within 7 days, or plain. Reports show plain dates instead.
 */
export function DueChip({
  date,
  zone,
  prefix = "",
}: {
  date: string;
  zone: string | null | undefined;
  prefix?: string;
}) {
  const state = dueState(date, zone);
  const day = shortDate(date);
  const label =
    state === "late"
      ? `Late · ${day}`
      : state === "today"
        ? "Today"
        : state === "tomorrow"
          ? "Tomorrow"
          : state === "week"
            ? `${WEEKDAY.format(new Date(`${date.slice(0, 10)}T12:00:00Z`))}, ${day}`
            : `${prefix}${day}`;
  return (
    <span className={`due-chip due-${state}`} title={day}>
      {label}
    </span>
  );
}
