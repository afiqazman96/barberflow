"use client";

import { useMemo } from "react";
import { useSession } from "@/components/auth/session-provider";
import { useAppStore } from "@/lib/store/app-store";
import type { QueueTicket, StaffMember, StaffStatus } from "@/lib/types";
import { byQueueOrder } from "@/lib/utils";

/**
 * Everything the staff portal screens read about "me".
 *
 * `staffId` comes from the session the layout guard resolved on the server —
 * the portal cannot render without one, so there is no anonymous fallback to
 * pick a barber at random.
 */
export function useStaffPortal() {
  const session = useSession();
  const staffId = session.staffId ?? "";
  const staffStatuses = useAppStore((s) => s.staffStatuses);
  const queue = useAppStore((s) => s.queue);
  const sales = useAppStore((s) => s.sales);
  const staffList = useAppStore((s) => s.staff);
  const chairs = useAppStore((s) => s.chairs);
  const updateStaffStatus = useAppStore((s) => s.updateStaffStatus);
  const updateQueueTicket = useAppStore((s) => s.updateQueueTicket);
  const assignChair = useAppStore((s) => s.assignChair);

  // Until the shop snapshot lands, "me" is who the session says — never
  // somebody else from the list.
  const staff: StaffMember = useMemo(() => {
    const found = staffList.find((s) => s.id === staffId);
    if (found) {
      // The team snapshot withholds contacts from non-owners for everyone
      // else's privacy, but that also blanks a barber's own email — they
      // signed in with it, so the session already has it.
      return found.email ? found : { ...found, email: session.email };
    }
    return {
      id: staffId,
      branchId: session.branchId ?? "",
      homeBranchId: session.branchId ?? "",
      name: session.name,
      role: "barber",
      phone: "",
      email: session.email,
      password: "",
      active: true,
      status: "off-duty",
      chairId: null,
      specialty: "",
      todaySales: 0,
      todayCommission: 0,
      todayCustomers: 0,
      monthlySales: 0,
      monthlyCommission: 0,
      monthlyTarget: 0,
      rating: 0,
    };
  }, [staffId, staffList, session.branchId, session.name, session.email]);

  const status: StaffStatus = staffStatuses[staffId] ?? staff?.status ?? "off-duty";

  const chair = useMemo(
    () =>
      chairs.find((c) => c.staffId === staffId) ??
      chairs.find((c) => c.id === staff?.chairId) ??
      null,
    [chairs, staff?.chairId, staffId],
  );

  const currentTicket = useMemo(
    () =>
      queue.find(
        (q) => q.assignedStaffId === staffId && q.status === "in-service",
      ),
    [queue, staffId],
  );

  const staffSales = useMemo(
    () => sales.filter((s) => s.staffId === staffId),
    [sales, staffId],
  );

  const historyTickets = useMemo(
    () =>
      queue.filter(
        (q) =>
          q.assignedStaffId === staffId &&
          (q.status === "completed" || q.status === "awaiting-payment"),
      ),
    [queue, staffId],
  );

  return {
    staffId,
    staff,
    status,
    chair,
    chairs,
    currentTicket,
    staffSales,
    historyTickets,
    queue,
    updateStaffStatus,
    updateQueueTicket,
    assignChair,
  };
}

/**
 * The customer this barber should take next. Someone the counter has already
 * called is standing up and comes before anyone still waiting: leaving them
 * out sent the barber the next number while the called one was passed over.
 */
export function findNextQueueTicket(
  queue: QueueTicket[],
  staffId: string,
  branchId?: string,
): QueueTicket | undefined {
  const mine = queue.filter(
    (q) =>
      (q.status === "waiting" || q.status === "called") &&
      (!branchId || q.branchId === branchId) &&
      (!q.assignedStaffId || q.assignedStaffId === staffId) &&
      (!q.preferredStaffId || q.preferredStaffId === staffId),
  );
  const rank = (q: QueueTicket) =>
    (q.status === "called" ? 0 : 2) + (q.preferredStaffId === staffId ? 0 : 1);

  return mine.sort((a, b) => rank(a) - rank(b) || byQueueOrder(a, b))[0];
}
