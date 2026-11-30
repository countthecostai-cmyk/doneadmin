/** Doer vetting helpers for Done Admin (Done migration 0019). */

/** Business days a Doer gets to respond to a pre-adverse notice (FCRA "reasonable period"). */
export const ADVERSE_WAIT_DAYS = 5;

export const REGISTRY_SEARCH_LINKS = [
  { label: "National registry (NSOPW)", href: "https://www.nsopw.gov/" },
  { label: "Texas DPS registry", href: "https://sor.dps.texas.gov/PublicSite/Search" },
] as const;

export type CheckStage =
  | "collecting_fee"
  | "ready_to_order"
  | "invited"
  | "in_progress"
  | "clear"
  | "needs_review"
  | "pre_adverse_sent"
  | "cleared_after_review"
  | "not_eligible"
  | "canceled";

export const CHECK_STAGE_LABEL: Record<CheckStage, string> = {
  collecting_fee: "Collecting fee",
  ready_to_order: "Fee paid, Doer can start",
  invited: "Waiting on Doer (Certn form)",
  in_progress: "Certn running",
  clear: "Clear",
  needs_review: "Needs review",
  pre_adverse_sent: "Pre-adverse notice sent",
  cleared_after_review: "Cleared after review",
  not_eligible: "Not eligible",
  canceled: "Canceled",
};

/** Weekdays between two dates (UTC), not counting the start day. */
export function businessDaysSince(from: Date, to: Date): number {
  let days = 0;
  const d = new Date(from);
  d.setUTCHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setUTCHours(0, 0, 0, 0);
  while (d < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) days++;
  }
  return days;
}

export function centsToDollars(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}
