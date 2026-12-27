"use server";

import { Prisma } from "@/generated/prisma/client";
import type { BookingStatus as PrismaBookingStatus } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/auth/types";
import {
  fillFromRecord,
  isUniqueViolation,
  resolveCustomerId,
} from "@/lib/customers/resolve";
import { notifyNewBooking } from "@/lib/notifications/actions";
import { memberNow } from "@/lib/catalog/queries";
import { prisma } from "@/lib/prisma";
import { bookableHours, closingMins, hhmmToMins, openingMins } from "@/lib/roster";
import { addDays, dateColumn, opsRulesFor, shopToday, toRoster } from "@/lib/shop/queries";

import { readOwnBookingId, rememberOwnBooking } from "./cookie";
import { mostAtOnce, type Span } from "./slots";
import type {
  BookingInput,
  BookingStatusChange,
  CreateBookingResult,
} from "./dto";
import {
  bookingSelect,
  HOLDING,
  timezoneForTenant,
  toBookingDto,
  toOwnBookingDto,
} from "./queries";
import { prismaBookingStatusFor } from "./status";
import { shopTimeToInstant } from "./time";

/**
 * Every write to appointments.
 *
 * Like the queue, nothing here publishes to Realtime: a trigger on `bookings`
 * pokes the branch topic for every committed write, whoever made it.
 *
 * Checking a booking in creates a queue ticket, so it lives with the queue in
 * `queue/actions.ts` (`checkInBooking`).
 */

/** Where a booking may be moved from, per destination. */
const MAY_MOVE_FROM: Record<BookingStatusChange, PrismaBookingStatus[]> = {
  "in-service": ["CHECKED_IN"],
  completed: ["CONFIRMED", "CHECKED_IN", "IN_SERVICE"],
  "no-show": ["CONFIRMED", "CHECKED_IN"],
  cancelled: ["CONFIRMED", "CHECKED_IN"],
};

const MAX_GRACE_MINS = 120;

/** Appointments one phone or email may hold ahead of time at a shop. */
const MAX_AHEAD = 3;

/** Longest a booking can run, so overlap checks know how far back to look. */
const LONGEST_MS = 24 * 60 * 60 * 1000;

/** Raised inside the booking transaction when the slot is already held. */
class SlotTaken extends Error {}

/** Postgres aborts the losing side of a Serializable conflict with this. */
function isSerializationFailure(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2034"
  );
}

type CreateArgs = {
  tenantId: string;
  input: BookingInput;
  /**
   * Customers are held to the shop's rules: ahead of now, inside the booking
   * window, during opening hours, with a barber rostered on and not on leave.
   * The counter may book outside them (after the fact, a favour, a walk-in
   * recorded late) — that is the owner's or cashier's call.
   */
  allowPast: boolean;
};

/**
 * The barbers who can do `durationMins` of work from `time` on `date`: at
 * work the whole while and not on leave — the same rule the booking form offers
 * times by. Null when the shop is closed then.
 */
async function barbersWorkingAt(
  branchId: string,
  barberIds: string[],
  date: string,
  time: string,
  durationMins: number,
): Promise<Set<string> | null> {
  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: { openHours: true },
  });
  const hours = { openHours: branch?.openHours ?? "" };
  const start = hhmmToMins(time);
  if (start < openingMins(hours) || start + durationMins > closingMins(hours)) {
    return null;
  }

  const [days, away] = await Promise.all([
    prisma.rosterDay.findMany({
      where: { staffId: { in: barberIds } },
      select: { staffId: true, weekday: true, off: true, start: true, end: true },
    }),
    prisma.staffLeave.findMany({
      where: { staffId: { in: barberIds }, date: dateColumn(date) },
      select: { staffId: true },
    }),
  ]);
  const roster = toRoster(days);
  const onLeave = new Set(away.map((l) => l.staffId));
  return new Set(
    barberIds.filter((id) => {
      const window = bookableHours(hours, roster[id], date, onLeave.has(id));
      return !!window && start >= window.from && start + durationMins <= window.to;
    }),
  );
}

async function createBooking({
  tenantId,
  input,
  allowPast,
}: CreateArgs): Promise<CreateBookingResult> {
  const name = input.name.trim();
  const phone = input.phone.trim() || null;
  const email = input.email?.trim().toLowerCase() || null;

  if (name.length === 0) {
    return { ok: false, error: "Name is required" };
  }
  if (!phone) {
    return { ok: false, error: "A phone number is required" };
  }

  const timeZone = await timezoneForTenant(tenantId);
  const scheduledAt = shopTimeToInstant(input.date, input.time, timeZone);
  if (!scheduledAt) {
    return { ok: false, error: "Pick a date and time" };
  }
  if (!allowPast && scheduledAt.getTime() <= Date.now()) {
    return { ok: false, error: "That time has already passed" };
  }

  const serviceIds = [...new Set(input.serviceIds)];
  if (serviceIds.length === 0) {
    return { ok: false, error: "Pick a service" };
  }
  const services = await prisma.service.findMany({
    where: { id: { in: serviceIds }, tenantId, active: true },
    select: { id: true, name: true, price: true, durationMins: true },
  });
  if (services.length !== serviceIds.length) {
    return { ok: false, error: "That service is no longer available" };
  }
  const ordered = serviceIds.map((id) => services.find((s) => s.id === id)!);

  const branchBarbers = await prisma.staff.findMany({
    where: {
      tenantId,
      active: true,
      OR: [
        { branchId: input.branchId, role: "BARBER" },
        { role: "OWNER", chairId: { not: null }, chair: { branchId: input.branchId } },
      ],
    },
    select: { id: true, name: true },
  });
  const barber = input.staffId
    ? branchBarbers.find((b) => b.id === input.staffId)
    : null;
  if (input.staffId && !barber) {
    return { ok: false, error: "That barber isn't at this branch" };
  }

  const durationMins = ordered.reduce((sum, s) => sum + s.durationMins, 0);

  let barbers = branchBarbers;
  const rules = await opsRulesFor(tenantId);
  if (!allowPast) {
    const today = shopToday(timeZone);
    // The window counts today, as the booking form does: 7 days is today + 6.
    if (input.date >= addDays(today, rules.advanceDays)) {
      return {
        ok: false,
        error: `Bookings open ${rules.advanceDays} days ahead`,
      };
    }
    const working = await barbersWorkingAt(
      input.branchId,
      branchBarbers.map((b) => b.id),
      input.date,
      input.time,
      durationMins,
    );
    if (!working) {
      return { ok: false, error: "The shop is closed at that time" };
    }
    if (working.size === 0) {
      return { ok: false, error: `No barber is working at ${input.time}` };
    }
    if (barber && !working.has(barber.id)) {
      return { ok: false, error: `${barber.name} isn't working at ${input.time}` };
    }
    barbers = branchBarbers.filter((b) => working.has(b.id));
  }

  // A customer gets the shop's grace period; the counter may set another.
  const gracePeriodMins =
    allowPast && Number.isFinite(input.gracePeriodMins)
      ? Math.min(MAX_GRACE_MINS, Math.max(0, Math.round(input.gracePeriodMins!)))
      : rules.gracePeriodMins;

  const wanted: Span = {
    from: scheduledAt.getTime(),
    to: scheduledAt.getTime() + durationMins * 60_000,
  };

  const customerId = await resolveCustomerId(tenantId, { name, phone, email });

  if (!allowPast) {
    // One person cannot sit on the whole day from their phone.
    const ahead = await prisma.booking.count({
      where: { tenantId, customerId, status: "CONFIRMED", scheduledAt: { gt: new Date() } },
    });
    if (ahead >= MAX_AHEAD) {
      return {
        ok: false,
        error: `You already have ${ahead} appointments booked — please call the shop for more`,
      };
    }
  }

  // The same rule the booking form greys slots out by, checked again here
  // because the slot may have gone while the form was open — and checked
  // and written inside one Serializable transaction, because two of these
  // requests landing at once must not both see the slot as free. Postgres
  // aborts the loser with a serialization failure rather than letting it
  // commit a second booking into a slot the first one just took; a specific
  // barber is additionally backstopped by a DB-level partial unique index
  // (migration 20261013000000_booking_slot_lock) for defense in depth.
  try {
    const row = await prisma.$transaction(
      async (tx) => {
        // Anyone whose appointment runs into this one, not just those starting
        // on the same minute: a 60-minute service at 14:00 holds 14:30 too.
        const taken = (
          await tx.booking.findMany({
            where: {
              branchId: input.branchId,
              scheduledAt: {
                gt: new Date(wanted.from - LONGEST_MS),
                lt: new Date(wanted.to),
              },
              status: { in: [...HOLDING, "IN_SERVICE"] },
            },
            select: { staffId: true, scheduledAt: true, durationMins: true },
          })
        )
          .map((b) => ({
            staffId: b.staffId,
            from: b.scheduledAt.getTime(),
            to: b.scheduledAt.getTime() + b.durationMins * 60_000,
          }))
          .filter((b) => b.to > wanted.from);
        if (barber && taken.some((b) => b.staffId === barber.id)) {
          throw new SlotTaken(`${barber.name} is already booked at ${input.time}`);
        }
        if (mostAtOnce(taken, wanted) >= barbers.length) {
          throw new SlotTaken(`${input.time} is fully booked`);
        }

        return tx.booking.create({
          data: {
            tenantId,
            branchId: input.branchId,
            customerId,
            customerName: name,
            customerPhone: phone,
            customerEmail: email,
            staffId: barber?.id ?? null,
            scheduledAt,
            durationMins,
            gracePeriodMins,
            services: {
              create: ordered.map((s) => ({
                serviceId: s.id,
                name: s.name,
                price: s.price,
                durationMins: s.durationMins,
              })),
            },
          },
          select: bookingSelect,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await notifyNewBooking({
      tenantId,
      branchId: input.branchId,
      customerName: name,
      time: input.time,
    });

    return { ok: true, data: { booking: toBookingDto(row, timeZone) } };
  } catch (cause) {
    if (cause instanceof SlotTaken) return { ok: false, error: cause.message };
    if (isUniqueViolation(cause) || isSerializationFailure(cause)) {
      return { ok: false, error: `${input.time} was just taken — pick another time` };
    }
    throw cause;
  }
}

/**
 * A customer books from their own phone. Unauthenticated by design; the
 * tenant is read off the branch, so a booking can only land in that shop.
 */
export async function bookAppointment(
  request: BookingInput,
): Promise<CreateBookingResult> {
  const branch = await prisma.branch.findUnique({
    where: { id: request.branchId },
    select: { tenantId: true, archived: true, tenant: { select: { status: true } } },
  });
  if (!branch || branch.archived || branch.tenant.status === "SUSPENDED") {
    return { ok: false, error: "This shop isn't taking bookings right now" };
  }
  const input = await fillFromRecord(branch.tenantId, request);
  if (!input.email?.trim()) {
    return { ok: false, error: "A valid email is required for your receipt" };
  }

  const result = await createBooking({
    tenantId: branch.tenantId,
    input,
    allowPast: false,
  });
  if (!result.ok) return result;

  await rememberOwnBooking(result.data.booking.id);
  const row = await prisma.booking.findUnique({
    where: { id: result.data.booking.id },
    select: { customer: { select: { membership: true, membershipUntil: true } } },
  });
  const member =
    !!row?.customer && memberNow(row.customer, await timezoneForTenant(branch.tenantId));
  return {
    ok: true,
    data: { ...result.data, booking: toOwnBookingDto(result.data.booking), member },
  };
}

/** The owner or counter books someone in by phone or at the desk. */
export async function createStaffBooking(
  input: BookingInput,
): Promise<CreateBookingResult> {
  const { staff } = await requireRole("OWNER", "CASHIER");

  const branch = await prisma.branch.findFirst({
    where: { id: input.branchId, tenantId: staff.tenantId },
    select: { id: true },
  });
  if (!branch || (staff.branchId && staff.branchId !== branch.id)) {
    return { ok: false, error: "Branch not found" };
  }

  return createBooking({ tenantId: staff.tenantId, input, allowPast: true });
}

/**
 * Complete, no-show or cancel a booking. Conditional on the status it may
 * come from, so two screens acting at once cannot undo each other.
 *
 * A booking that is cancelled or missed after check-in takes its place in
 * line with it: the waiting ticket goes the same way, in the same transaction.
 */
export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatusChange,
): Promise<ActionResult> {
  const { staff } = await requireRole("OWNER", "CASHIER");

  const target = prismaBookingStatusFor(status);
  const from = MAY_MOVE_FROM[status];
  if (!target || !from) {
    return { ok: false, error: "Unknown status" };
  }

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, tenantId: staff.tenantId },
    select: { id: true, branchId: true, status: true, queueTicketId: true },
  });
  if (!booking || (staff.branchId && staff.branchId !== booking.branchId)) {
    return { ok: false, error: "Appointment not found" };
  }
  if (booking.status === target) {
    return { ok: true };
  }
  // A visit is completed by its payment; by hand it would leave no sale.
  if (target === "COMPLETED" && staff.role !== "OWNER") {
    return { ok: false, error: "Check them in and take the payment on the POS" };
  }

  const moved = await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: booking.id, status: { in: from } },
      data: { status: target },
    });
    if (updated.count > 0 && booking.queueTicketId && (target === "NO_SHOW" || target === "CANCELLED")) {
      await tx.queueTicket.updateMany({
        where: { id: booking.queueTicketId, status: { in: ["WAITING", "CALLED"] } },
        data: { status: target },
      });
    }
    return updated.count;
  });
  if (moved === 0) {
    return { ok: false, error: "That appointment has already moved on" };
  }

  return { ok: true };
}

/** The customer cancels the booking this device made, found by its cookie. */
export async function cancelMyBooking(): Promise<ActionResult> {
  const bookingId = await readOwnBookingId();
  if (!bookingId) {
    return { ok: false, error: "We couldn't find your booking on this device" };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { tenantId: true, branch: { select: { phone: true } } },
  });
  if (!booking) {
    return { ok: false, error: "We couldn't find your booking on this device" };
  }
  const { cancelHours } = await opsRulesFor(booking.tenantId);

  const cancelled = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      // Once checked in they are in the queue — leaving is done from there.
      status: "CONFIRMED",
      scheduledAt: { gt: new Date(Date.now() + cancelHours * 3600_000) },
    },
    data: { status: "CANCELLED" },
  });
  if (cancelled.count === 0) {
    return {
      ok: false,
      error: `Cancellations close ${cancelHours}h before the appointment — please call ${booking.branch.phone ?? "the shop"}`,
    };
  }

  return { ok: true };
}
