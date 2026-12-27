"use server";

import { prisma } from "@/lib/prisma";

import { findCustomerByPhone } from "./resolve";

/**
 * Has this shop seen this number before? Lets a returning customer skip the
 * rest of the form when they scan the QR.
 *
 * Unauthenticated by design, so it answers yes or no and nothing else: a phone
 * number isn't proof of identity, and whoever typed it must not be handed the
 * name or email behind it. The join and booking actions fill those in on the
 * server.
 */
export async function recognisePhone(
  branchId: string,
  phone: string,
): Promise<{ known: boolean; hasEmail: boolean }> {
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { tenantId: true, archived: true },
  });
  const customer =
    branch && !branch.archived ? await findCustomerByPhone(branch.tenantId, phone) : null;
  return { known: !!customer, hasEmail: !!customer?.email };
}
