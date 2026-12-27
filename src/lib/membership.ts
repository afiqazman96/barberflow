import type { Customer, MembershipPlan } from "@/lib/types";

/**
 * How long a membership lasts and which plan a customer may be sold. Pure, so
 * the POS offers exactly what the server will accept. Days are `YYYY-MM-DD` on
 * the shop's calendar, which compare correctly as strings.
 */

/** How long before the last day the same plan can be sold again. */
export const RENEW_WINDOW_DAYS = 30;

type Tier = Customer["membership"];

const RANK: Record<Tier, number> = { none: 0, silver: 1, gold: 2, platinum: 3 };

/** What a customer holds: a tier, and the last day it is good for. */
export type Holding = { tier: Tier; until?: string | null };

export type PlanOffer = "join" | "renew" | "upgrade";

/** The same day next year; 29 February becomes the 28th. */
export function yearAfter(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return new Date(Date.UTC(year + 1, month - 1, Math.min(day, last))).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Still good today, the last day included. */
export function isActiveMember({ tier, until }: Holding, today: string): boolean {
  return tier !== "none" && (!until || until >= today);
}

/** What selling `plan` would be for this customer, or null if it can't be sold. */
export function planOffer(
  held: Holding,
  plan: MembershipPlan["tier"],
  today: string,
): PlanOffer | null {
  if (!isActiveMember(held, today)) return "join";
  if (RANK[plan] > RANK[held.tier]) return "upgrade";
  if (plan === held.tier && (!held.until || daysBetween(today, held.until) <= RENEW_WINDOW_DAYS)) {
    return "renew";
  }
  return null;
}

/** The last day of the membership a sale made today gives. */
export function newUntil(offer: PlanOffer, held: Holding, today: string): string {
  // Renewing early keeps the days already paid for.
  return yearAfter(offer === "renew" && held.until ? held.until : today);
}
