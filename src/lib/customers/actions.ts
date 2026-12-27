"use server";

import { timezoneForTenant } from "@/lib/bookings/queries";
import { memberTier } from "@/lib/catalog/queries";
import { prisma } from "@/lib/prisma";
import { ticketHeldBy } from "@/lib/queue/queries";
import type { Customer } from "@/lib/types";

import { findCustomerByPhone } from "./resolve";

/**
 * Has this shop seen this number before? Lets a returning customer skip the
 * rest of the form when they scan the QR.
 *
 * Unauthenticated by design, and a phone number isn't proof of identity:
 * whoever typed it learns whether the shop knows it, its membership, and
 * whether it is in today's line — never the name or email behind it. The join
 * and booking actions fill those in on the server.
 */
export async function recognisePhone(
  branchId: string,
  phone: string,
): Promise<{
  known: boolean;
  hasEmail: boolean;
  membership: Customer["membership"];
  inLine: boolean;
}> {
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { id: true, tenantId: true, archived: true },
  });
  if (!branch || branch.archived) {
    return { known: false, hasEmail: false, membership: "none", inLine: false };
  }
  const customer = await findCustomerByPhone(branch.tenantId, phone);
  const [timeZone, held] = await Promise.all([
    timezoneForTenant(branch.tenantId),
    ticketHeldBy(branch, phone),
  ]);
  return {
    known: !!customer,
    hasEmail: !!customer?.email,
    membership: memberTier(customer, timeZone),
    inLine: !!held?.inLine,
  };
}
