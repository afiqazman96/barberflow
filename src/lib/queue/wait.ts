import "server-only";

import { prisma } from "@/lib/prisma";

const MAX_MINS = 600;

/**
 * How long someone joining this branch's line now should expect to wait: the
 * minutes of work already ahead of them, shared between the barbers on shift.
 * With nobody clocked in yet, one barber is assumed.
 */
export async function waitAtBranch(
  branchId: string,
  queueDate: Date,
): Promise<{ mins: number; waiting: number }> {
  const [ahead, onFloor] = await Promise.all([
    prisma.queueTicket.findMany({
      where: { branchId, queueDate, status: { in: ["WAITING", "CALLED", "IN_SERVICE"] } },
      select: { status: true, startedAt: true, services: { select: { durationMins: true } } },
    }),
    prisma.shift.count({
      where: {
        branchId,
        endedAt: null,
        staff: { active: true, OR: [{ role: "BARBER" }, { role: "OWNER", chairId: { not: null } }] },
      },
    }),
  ]);

  const now = Date.now();
  let work = 0;
  let busy = 0;
  let waiting = 0;
  for (const ticket of ahead) {
    const length = ticket.services.reduce((sum, s) => sum + s.durationMins, 0);
    if (ticket.status === "IN_SERVICE") {
      busy += 1;
      const done = ticket.startedAt ? (now - ticket.startedAt.getTime()) / 60_000 : 0;
      work += Math.max(0, length - done);
    } else {
      waiting += 1;
      work += length;
    }
  }
  const barbers = Math.max(1, onFloor);
  // Somebody is free and nobody is ahead: no wait at all.
  if (waiting === 0 && busy < barbers) return { mins: 0, waiting };
  return { mins: Math.min(MAX_MINS, Math.max(1, Math.round(work / barbers))), waiting };
}
