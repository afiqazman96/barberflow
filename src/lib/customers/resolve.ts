import "server-only";

import { prisma } from "@/lib/prisma";
import { phoneKeyOf } from "@/lib/utils";

/** Below this many digits, a fragment is too short to trust as a match —
 * same threshold the same-day duplicate-ticket check uses. */
const MIN_PHONE_DIGITS = 8;

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export type Contact = { name: string; phone: string | null; email: string | null };

/**
 * Customers are matched on phone or email rather than created per visit
 * (BACKEND_HANDOFF §4.5), so a returning walk-in keeps one CRM record.
 */
export async function resolveCustomerId(
  tenantId: string,
  contact: Contact,
  hintId?: string,
): Promise<string> {
  const find = async () => {
    if (hintId) {
      const hinted = await prisma.customer.findFirst({
        where: { id: hintId, tenantId },
        select: { id: true },
      });
      if (hinted) return hinted.id;
    }
    const phoneKey = phoneKeyOf(contact.phone);
    if (phoneKey.length >= MIN_PHONE_DIGITS) {
      // Phone isn't stored normalized, and two visits can type it
      // differently ("012-345 6789" vs "+60123456789") — compare on digits
      // only, country code dropped, rather than trusting an exact match.
      const candidates = await prisma.customer.findMany({
        where: { tenantId, phone: { not: null } },
        select: { id: true, phone: true },
      });
      const byPhone = candidates.find((c) => phoneKeyOf(c.phone) === phoneKey);
      if (byPhone) return byPhone.id;
    }
    if (contact.email) {
      const byEmail = await prisma.customer.findFirst({
        where: { tenantId, email: contact.email },
        select: { id: true },
      });
      if (byEmail) return byEmail.id;
    }
    return null;
  };

  const existing = await find();
  if (existing) return existing;

  try {
    const created = await prisma.customer.create({
      data: { tenantId, ...contact },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    // Two joins with the same contact raced; the other one made the record.
    if (!isUniqueViolation(error)) throw error;
    const raced = await find();
    if (raced) return raced;
    throw error;
  }
}
