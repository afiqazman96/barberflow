import { bookableHours, hhmmToMins, leaveOn } from "@/lib/roster";
import type { Booking, Branch, LeaveEntry, RosterDay } from "@/lib/types";

/**
 * Which times can be booked. The booking form and the server both decide with
 * this, so a customer is never offered a time the shop then refuses.
 */

export type Span = { from: number; to: number };

/** The most of these spans running at the same moment inside `within`. */
export function mostAtOnce(spans: Span[], within: Span): number {
  // It can only rise where something starts, so those are the moments to look at.
  const moments = [within.from, ...spans.map((s) => s.from)].filter(
    (t) => t >= within.from && t < within.to,
  );
  return Math.max(0, ...moments.map((t) => spans.filter((s) => s.from <= t && t < s.to).length));
}

/** Bookings in these states have a barber's time. */
const HOLDS: Booking["status"][] = ["confirmed", "checked-in", "in-service"];

const hhmm = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

export type Slot = {
  time: string;
  /** Barbers who could take it; empty when nobody can. */
  free: string[];
};

/** Every start time a branch offers on a date, and who is free at each. */
export function slotsFor({
  branch,
  barberIds,
  roster,
  leaves,
  bookings,
  date,
  slotMins,
  durationMins,
  after,
}: {
  branch: Pick<Branch, "id" | "openHours">;
  barberIds: string[];
  roster: Record<string, RosterDay[]>;
  leaves: LeaveEntry[];
  bookings: Booking[];
  date: string;
  slotMins: number;
  durationMins: number;
  /** Minutes past midnight already gone, when the date is today. */
  after: number;
}): Slot[] {
  if (slotMins <= 0) return [];
  const hours = barberIds.flatMap((id) => {
    const window = bookableHours(branch, roster[id], date, !!leaveOn(leaves, id, date));
    return window ? [{ id, ...window }] : [];
  });
  if (hours.length === 0) return [];

  const taken = bookings
    .filter((b) => b.branchId === branch.id && b.date === date && HOLDS.includes(b.status))
    .map((b) => {
      const from = hhmmToMins(b.time);
      return { staffId: b.staffId, from, to: from + b.durationMins };
    });

  const slots: Slot[] = [];
  const first = Math.min(...hours.map((h) => h.from));
  const last = Math.max(...hours.map((h) => h.to));
  for (let from = first; from < 24 * 60 && from + durationMins <= last; from += slotMins) {
    const wanted = { from, to: from + durationMins };
    const working = hours.filter((h) => from >= h.from && wanted.to <= h.to);
    const clashing = taken.filter((t) => t.from < wanted.to && t.to > wanted.from);
    const full = mostAtOnce(clashing, wanted) >= working.length;
    slots.push({
      time: hhmm(from),
      free:
        full || from <= after
          ? []
          : working.filter((w) => !clashing.some((t) => t.staffId === w.id)).map((w) => w.id),
    });
  }
  return slots;
}
