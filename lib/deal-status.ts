/**
 * Moves a deal's status forward to match the dates entered on it (Sisu
 * behaviour). Never moves it back, and never touches a closed deal or an
 * expired or lost one except to mark it lost from a lost date.
 */
const PROGRESSION = [
  "pipeline",
  "appointment_met",
  "signed",
  "live_listing",
  "pending",
  "closed",
] as const;

export interface DealDates {
  appointment_date?: string | null;
  signed_date?: string | null;
  live_date?: string | null;
  under_contract_date?: string | null;
  closed_date?: string | null;
  lost_date?: string | null;
}

export function statusFromDates(current: string, d: DealDates): string {
  if (d.lost_date && current !== "closed") return "lost";
  const rank = PROGRESSION.indexOf(current as (typeof PROGRESSION)[number]);
  if (rank < 0) return current; // expired or lost: leave alone
  const target = d.closed_date
    ? "closed"
    : d.under_contract_date
      ? "pending"
      : d.live_date
        ? "live_listing"
        : d.signed_date
          ? "signed"
          : d.appointment_date
            ? "appointment_met"
            : null;
  if (!target) return current;
  return PROGRESSION.indexOf(target) > rank ? target : current;
}
