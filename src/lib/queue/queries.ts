import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { QueueStatus as PrismaQueueStatus } from "@/generated/prisma/enums";
import { requireShopSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AUTO_CLOSE_GRACE_MINS, closingMins } from "@/lib/roster";
import type { QueueTicket, StaffStatus } from "@/lib/types";
import { appStatusFor } from "@/lib/staff/status";
import { maskEmail, maskName, phoneKeyOf } from "@/lib/utils";
import { effectiveBranchIdFor } from "@/lib/shop/effective-branch";

import { readOwnBookingId } from "@/lib/bookings/cookie";

import { memberTier } from "@/lib/catalog/queries";
import { timezoneForTenant } from "@/lib/bookings/queries";

import { readFollow, readOwnTicketId } from "./cookie";
import { closeEarlierDays } from "./housekeeping";
import type { QueueSnapshot } from "./dto";
import { appQueueSourceFor, appQueueStatusFor } from "./status";

const DEFAULT_TIMEZONE = "Asia/Kuala_Lumpur";

/** Tickets a stranger in the lobby may see — everyone still on the floor. */
const PUBLIC_STATUSES: PrismaQueueStatus[] = ["WAITING", "CALLED", "IN_SERVICE"];

export const ticketSelect = {
  id: true,
  number: true,
  branchId: true,
  customerId: true,
  customerName: true,
  customerPhone: true,
  customerEmail: true,
  preferredStaffId: true,
  assignedStaffId: true,
  chairId: true,
  status: true,
  source: true,
  estimatedWaitMins: true,
  createdAt: true,
  startedAt: true,
  services: {
    orderBy: { id: "asc" },
    select: { serviceId: true, name: true },
  },
  booking: { select: { id: true } },
} satisfies Prisma.QueueTicketSelect;

type TicketRow = Prisma.QueueTicketGetPayload<{ select: typeof ticketSelect }>;

/** A ticket row as the store's `QueueTicket`, with everything on it. */
export function toTicketDto(row: TicketRow): QueueTicket {
  return {
    id: row.id,
    number: row.number,
    branchId: row.branchId,
    customerId: row.customerId,
    customerName: row.customerName,
    customerPhone: row.customerPhone ?? "",
    customerEmail: row.customerEmail ?? undefined,
    serviceIds: row.services.map((s) => s.serviceId),
    serviceNames: row.services.map((s) => s.name),
    preferredStaffId: row.preferredStaffId,
    assignedStaffId: row.assignedStaffId,
    chairId: row.chairId,
    status: appQueueStatusFor(row.status),
    bookingId: row.booking?.id,
    estimatedWaitMins: row.estimatedWaitMins,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString(),
    source: appQueueSourceFor(row.source),
  };
}

/**
 * The same ticket as somebody else may see it: no contact details, a
 * shortened name, and no real id — the id is what proves a ticket is yours
 * (see `cookie.ts`), so it must not be handed to the rest of the queue.
 */
function toPublicTicketDto(row: TicketRow): QueueTicket {
  return {
    ...toTicketDto(row),
    id: `${row.branchId}:${row.number}`,
    customerId: "",
    customerName: maskName(row.customerName),
    customerPhone: "",
    customerEmail: undefined,
    bookingId: undefined,
  };
}

/**
 * A customer's own ticket, for their phone. The join may have been made with
 * nothing but a phone number the shop knew, so the name and email from the
 * record are shortened: no more than the lobby screen shows, and enough for
 * the real person to recognise.
 */
export function toOwnTicketDto(ticket: QueueTicket): QueueTicket {
  return {
    ...ticket,
    customerId: "",
    customerName: maskName(ticket.customerName),
    customerPhone: "",
    customerEmail: ticket.customerEmail && maskEmail(ticket.customerEmail),
  };
}

/**
 * Today's ticket at a branch held under a phone number or email, whoever took
 * it: the counter, this phone or another one. The one furthest ahead when a
 * family shares a number; one already finished only when none is in line.
 */
export async function ticketHeldBy(
  branch: { id: string; tenantId: string },
  contact: string,
): Promise<{ id: string; inLine: boolean } | null> {
  const email = contact.includes("@") ? contact.trim().toLowerCase() : null;
  const phoneKey = email ? "" : phoneKeyOf(contact);
  if (!email && phoneKey.length < 8) return null;
  const rows = await prisma.queueTicket.findMany({
    where: { branchId: branch.id, queueDate: await queueDateForTenant(branch.tenantId) },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      status: true,
      customerPhone: true,
      customerEmail: true,
      customer: { select: { phone: true, email: true } },
    },
  });
  const same = email
    ? (value?: string | null) => value?.trim().toLowerCase() === email
    : (value?: string | null) => phoneKeyOf(value) === phoneKey;
  const theirs = rows.filter((t) =>
    email
      ? same(t.customerEmail) || same(t.customer?.email)
      : same(t.customerPhone) || same(t.customer?.phone),
  );
  const waiting = theirs.find((t) => PUBLIC_STATUSES.includes(t.status));
  const found = waiting ?? theirs[theirs.length - 1];
  return found ? { id: found.id, inLine: !!waiting } : null;
}

async function followedTicketId(): Promise<string | null> {
  const follow = await readFollow();
  if (!follow) return null;
  const branch = await prisma.branch.findUnique({
    where: { id: follow.branchId },
    select: { id: true, tenantId: true },
  });
  return branch ? ((await ticketHeldBy(branch, follow.contact))?.id ?? null) : null;
}

/**
 * Today's ticket for this phone: the one it took itself, the one it follows,
 * or the one its booking became at check-in. One still in the shop wins over
 * one already finished. Null when they are all from another day.
 */
export async function ownTicketToday(): Promise<{
  id: string;
  branchId: string;
  tenantId: string;
  ticket: QueueTicket;
} | null> {
  const [takenId, followedId, bookingId] = await Promise.all([
    readOwnTicketId(),
    followedTicketId(),
    readOwnBookingId(),
  ]);
  // A booked customer holds the booking's cookie, not a ticket's: once the
  // counter checks them in, the ticket linked to that booking is theirs.
  const bookedId = bookingId
    ? (
        await prisma.booking.findUnique({
          where: { id: bookingId },
          select: { queueTicketId: true },
        })
      )?.queueTicketId
    : null;
  const ids = [followedId, takenId, bookedId].filter((id): id is string => !!id);
  if (ids.length === 0) return null;

  const rows = await prisma.queueTicket.findMany({
    where: { id: { in: ids } },
    select: {
      ...ticketSelect,
      tenantId: true,
      queueDate: true,
      customer: { select: { membership: true, membershipUntil: true } },
    },
  });
  const today: typeof rows = [];
  for (const id of new Set(ids)) {
    const row = rows.find((r) => r.id === id);
    // Yesterday's ticket is history, not a place in today's line.
    if (
      row &&
      row.queueDate.getTime() === (await queueDateForTenant(row.tenantId)).getTime()
    ) {
      today.push(row);
    }
  }
  const row = today.find((r) => PUBLIC_STATUSES.includes(r.status)) ?? today[0];
  if (!row) return null;
  const viewOnly = row.id !== takenId;
  const ticket = toOwnTicketDto(toTicketDto(row));
  return {
    id: row.id,
    branchId: row.branchId,
    tenantId: row.tenantId,
    ticket: {
      ...ticket,
      // The real ids prove a ticket or booking is yours (see `cookie.ts`), so
      // a phone that only looked one up is given the lobby's.
      ...(viewOnly && {
        id: `${row.branchId}:${row.number}`,
        bookingId: row.id === bookedId ? ticket.bookingId : undefined,
      }),
      membership: memberTier(row.customer, await timezoneForTenant(row.tenantId)),
      viewOnly,
    },
  };
}

/**
 * The service day a ticket belongs to: the calendar date in the shop's own
 * timezone, stored at midnight UTC (see `QueueCounter.queueDate`).
 */
export function queueDateIn(timezone: string, now: Date = new Date()): Date {
  const ymd = (zone: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);

  let day: string;
  try {
    day = ymd(timezone);
  } catch {
    // An unknown zone name in settings must not take the queue down.
    day = ymd(DEFAULT_TIMEZONE);
  }
  return new Date(`${day}T00:00:00.000Z`);
}

export async function queueDateForTenant(tenantId: string): Promise<Date> {
  const [settings, branches] = await Promise.all([
    prisma.tenantSettings.findUnique({
      where: { tenantId },
      select: { timezone: true },
    }),
    prisma.branch.findMany({
      where: { tenantId, archived: false },
      select: { openHours: true },
    }),
  ]);
  // A shop open past midnight is still working through last night's queue: its
  // day turns over once the latest branch has closed, not on the stroke of 12.
  const lateMins = Math.max(
    0,
    ...branches.map((b) => closingMins({ openHours: b.openHours ?? "" }) - 24 * 60),
  );
  const overrun = lateMins > 0 ? lateMins + AUTO_CLOSE_GRACE_MINS : 0;
  return queueDateIn(
    settings?.timezone ?? DEFAULT_TIMEZONE,
    new Date(Date.now() - overrun * 60_000),
  );
}

/** Staff working at any of these branches right now, covering ones included. */
const workingAt = (branchIds: string[]) => ({
  OR: [
    { branchId: { in: branchIds }, role: { not: "OWNER" as const } },
    {
      role: { not: "OWNER" as const },
      shifts: { some: { endedAt: null, branchId: { in: branchIds } } },
    },
    {
      role: "OWNER" as const,
      chairId: { not: null },
      chair: { branchId: { in: branchIds } },
    },
  ],
});

/**
 * Who is on the floor at these branches. Just ids and statuses — the same
 * thing the lobby screen's chair list already shows next to each name.
 */
async function branchStaffStatuses(
  branchIds: string[],
): Promise<Record<string, StaffStatus>> {
  if (branchIds.length === 0) return {};
  const rows = await prisma.staff.findMany({
    where: {
      active: true,
      ...workingAt(branchIds),
    },
    select: { id: true, status: true },
  });
  return Object.fromEntries(rows.map((r) => [r.id, appStatusFor(r.status)]));
}

/**
 * Today's queue for the signed-in staff member, plus any ticket from an
 * earlier day that is still awaiting payment.
 *
 * Cashiers and barbers get their own branch; an owner spans every branch in
 * the shop, so they get all of them and can switch without refetching. The
 * tenant and branch come from the session row, never from the request.
 */
export async function staffQueueSnapshot(): Promise<QueueSnapshot> {
  const { staff } = await requireShopSession();

  const effectiveBranchId = await effectiveBranchIdFor(staff);
  const branchIds = effectiveBranchId
    ? [effectiveBranchId]
    : (
        await prisma.branch.findMany({
          where: { tenantId: staff.tenantId },
          select: { id: true },
        })
      ).map((b) => b.id);

  const queueDate = await queueDateForTenant(staff.tenantId);
  await closeEarlierDays(staff.tenantId, queueDate);

  const rows = await prisma.queueTicket.findMany({
    where: {
      tenantId: staff.tenantId,
      branchId: { in: branchIds },
      OR: [
        { queueDate },
        // Still owed from an earlier day — kept in view until it is paid,
        // so it cannot drop off the counter's screens unsettled.
        { queueDate: { lt: queueDate }, status: "AWAITING_PAYMENT" },
      ],
    },
    // Newest first — the order the store has always kept its queue in.
    orderBy: { createdAt: "desc" },
    select: ticketSelect,
  });

  return {
    tickets: rows.map(toTicketDto),
    branchIds,
    staffStatuses: await branchStaffStatuses(branchIds),
  };
}

/**
 * Today's queue for one branch as the lobby may see it, for the TV display and
 * for customers following their place in line.
 *
 * Unauthenticated by design — customers never log in — so it carries only
 * what is already on the lobby screen. The one exception is the caller's own
 * ticket, recognised by its cookie, which comes back whole. If that ticket is
 * at a different branch from the one asked for, its branch is included too, so
 * the tracking screen still works after a refresh.
 */
export async function publicQueueSnapshot(
  branchId: string | null,
): Promise<QueueSnapshot> {
  const own = await ownTicketToday();

  const tickets: QueueTicket[] = [];
  const branchIds: string[] = [];
  let ownTicketId: string | null = null;

  const branch = branchId
    ? await prisma.branch.findUnique({
        where: { id: branchId },
        select: { id: true, tenantId: true },
      })
    : null;

  const scopes: { branchId: string; tenantId: string }[] = [];
  if (branch) scopes.push({ branchId: branch.id, tenantId: branch.tenantId });
  if (own && own.branchId !== branch?.id) {
    scopes.push({ branchId: own.branchId, tenantId: own.tenantId });
  }

  for (const scope of scopes) {
    const queueDate = await queueDateForTenant(scope.tenantId);
    const rows = await prisma.queueTicket.findMany({
      where: {
        branchId: scope.branchId,
        queueDate,
        status: { in: PUBLIC_STATUSES },
      },
      orderBy: { createdAt: "desc" },
      select: ticketSelect,
    });
    branchIds.push(scope.branchId);
    for (const row of rows) {
      if (row.id !== own?.id) tickets.push(toPublicTicketDto(row));
    }
  }

  if (own) {
    ownTicketId = own.ticket.id;
    tickets.unshift(own.ticket);
  }

  return {
    tickets,
    branchIds,
    ownTicketId,
    staffStatuses: await branchStaffStatuses(branchIds),
  };
}
