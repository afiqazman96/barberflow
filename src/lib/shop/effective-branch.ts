import "server-only";

import type { Staff } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Wherever a barber or cashier is actually clocked in right now, falling
 * back to their home branch when no shift is open. Owners have no branch of
 * their own and are not shift-tracked — null means "every branch", same as
 * `Staff.branchId === null` already meant.
 */
export async function effectiveBranchIdFor(
  staff: Pick<Staff, "id" | "role" | "branchId">,
): Promise<string | null> {
  if (staff.role === "OWNER") return null;
  const open = await prisma.shift.findFirst({
    where: { staffId: staff.id, endedAt: null },
    select: { branchId: true },
  });
  return open?.branchId ?? staff.branchId ?? null;
}

/**
 * Same, batched for several staff — one query instead of N. Used only by
 * `team.ts`, to tell others which branch each person works at — unlike the
 * singular version above, an owner acting as a barber (non-null `chairId`)
 * is resolved to their chair's branch here, not left spanning every branch.
 */
export async function effectiveBranchIdsFor(
  rows: Pick<Staff, "id" | "role" | "branchId" | "chairId">[],
): Promise<Map<string, string | null>> {
  const barberIds = rows.filter((r) => r.role !== "OWNER").map((r) => r.id);
  const open = barberIds.length
    ? await prisma.shift.findMany({
        where: { staffId: { in: barberIds }, endedAt: null },
        select: { staffId: true, branchId: true },
      })
    : [];
  const openBy = new Map(open.map((s) => [s.staffId, s.branchId]));

  const ownerChairIds = rows
    .filter((r) => r.role === "OWNER" && r.chairId)
    .map((r) => r.chairId as string);
  const chairs = ownerChairIds.length
    ? await prisma.chair.findMany({
        where: { id: { in: ownerChairIds } },
        select: { id: true, branchId: true },
      })
    : [];
  const branchByChair = new Map(chairs.map((c) => [c.id, c.branchId]));

  return new Map(
    rows.map((r) => [
      r.id,
      r.role === "OWNER"
        ? (r.chairId ? branchByChair.get(r.chairId) ?? null : null)
        : (openBy.get(r.id) ?? r.branchId ?? null),
    ]),
  );
}
