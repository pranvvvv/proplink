export const PLAN = {
  name: "PropLink Pro",
  priceRupees: 349,
  pricePaise: 34900,
  periodDays: 30,
  trialDays: 3,
} as const;

export type SubState = {
  status: "trial" | "active" | "expired";
  activeUntil: number; // ms timestamp the user has access until
  daysLeft: number;
};

export function subState(u: { trial_ends_at: number; paid_until: number }, at = Date.now()): SubState {
  const until = Math.max(u.trial_ends_at, u.paid_until);
  const daysLeft = Math.max(0, Math.ceil((until - at) / 86400000));
  if (u.paid_until > at) return { status: "active", activeUntil: u.paid_until, daysLeft };
  if (u.trial_ends_at > at) return { status: "trial", activeUntil: u.trial_ends_at, daysLeft };
  return { status: "expired", activeUntil: until, daysLeft: 0 };
}
