import type { Subscription } from "@/lib/types";
import type { schema } from "./db";

type Row = typeof schema.subscriptions.$inferSelect;

const today = () => new Date().toISOString().slice(0, 10);

/** "Expired" is derived, never stored: a cancelled plan simply runs out on its end date. */
export function toSubscription(row: Row): Subscription {
  const { id, providerId, plan, priceCents, currency, cycle, renewsOn, endsOn } = row;
  const status = row.status === "cancelled" && (!endsOn || endsOn < today()) ? "expired" : row.status;
  return { id, providerId, plan, priceCents, currency, cycle, renewsOn, endsOn, status };
}

export const hasAccess = (s: Subscription) => s.status === "active" || s.status === "cancelled";

export const monthlyCents = (s: Pick<Subscription, "priceCents" | "cycle">) =>
  s.priceCents === null ? null : s.cycle === "yearly" ? Math.round(s.priceCents / 12) : s.priceCents;

export interface ServiceValue {
  hours: number;
  /** Null when no price was entered or nothing was watched. */
  centsPerHour: number | null;
  verdict: "unused" | "low" | "fair" | "great" | "unknown";
}

/** Judges a plan by what the household actually watched on it over the last 30 days. */
export function valueOf(s: Subscription, seconds: number, ageDays: number): ServiceValue {
  const hours = seconds / 3600;
  const monthly = monthlyCents(s);
  const centsPerHour = monthly !== null && hours > 0 ? Math.round(monthly / hours) : null;
  // A plan added this week has not had a fair chance yet.
  if (seconds === 0) return { hours, centsPerHour, verdict: ageDays >= 14 ? "unused" : "unknown" };
  if (centsPerHour === null) return { hours, centsPerHour, verdict: "unknown" };
  return { hours, centsPerHour, verdict: centsPerHour > 500 ? "low" : centsPerHour > 200 ? "fair" : "great" };
}
