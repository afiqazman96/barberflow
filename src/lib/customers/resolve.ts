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

/**
 * The customer behind a phone number, however either was typed.
 *
 * Phone isn't stored normalized, and two visits can type it differently
 * ("012-345 6789" vs "+60123456789") — compare on digits only, country code
 * dropped, rather than trusting an exact match.
 */
export async function findCustomerByPhone(
  tenantId: string,
  phone: string | null | undefined,
): Promise<{ id: string; name: string; email: string | null } | null> {
  const phoneKey = phoneKeyOf(phone);
  if (phoneKey.length < MIN_PHONE_DIGITS) return null;
  const candidates = await prisma.customer.findMany({
    where: { tenantId, phone: { not: null } },
    // Always the same one, should a shop still hold two for one number.
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, phone: true },
  });
  const match = candidates.find((c) => phoneKeyOf(c.phone) === phoneKey);
  return match ? { id: match.id, name: match.name, email: match.email } : null;
}

/**
 * A returning customer's form leaves out what the shop already has; fill the
 * blanks from their record. Whatever they did type is kept.
 */
export async function fillFromRecord<
  T extends { name: string; phone?: string; email?: string },
>(tenantId: string, input: T): Promise<T> {
  if (input.name.trim() && input.email?.trim()) return input;
  const record = await findCustomerByPhone(tenantId, input.phone);
  if (!record) return input;
  return {
    ...input,
    name: input.name.trim() || record.name,
    email: input.email?.trim() || record.email || undefined,
  };
}

/**
 * Adds a phone or email the customer's record is missing, so either one finds
 * them next time. Never replaces what is there, and only to be called once the
 * counter has served them: a join is anonymous, and must not be able to attach
 * a stranger's email to somebody's record.
 */
export async function addMissingContact(
  tenantId: string,
  customerId: string,
  contact: { phone: string | null; email: string | null },
): Promise<void> {
  const add = async (field: "phone" | "email", value: string | null) => {
    if (!value) return;
    try {
      await prisma.customer.updateMany({
        where: { id: customerId, tenantId, [field]: null },
        data: { [field]: value },
      });
    } catch (error) {
      // Another record already holds it; the owner can merge the two.
      if (!isUniqueViolation(error)) throw error;
    }
  };
  const phoneTaken =
    !contact.phone || (await findCustomerByPhone(tenantId, contact.phone)) !== null;
  if (!phoneTaken) await add("phone", contact.phone);
  await add("email", contact.email);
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
    const byPhone = await findCustomerByPhone(tenantId, contact.phone);
    if (byPhone) return byPhone.id;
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
