import "server-only";

import { cookies } from "next/headers";

/**
 * Customers never log in, so "this is my ticket" is carried by an httpOnly
 * cookie set when they join. The ticket id is the capability: it is never
 * sent to another customer (public snapshots replace other people's ids, and
 * the Realtime poke carries none), so holding it means you joined with it.
 */
const COOKIE = "bf_queue_ticket";

/** A ticket only matters for the day it was issued. */
const MAX_AGE_SECONDS = 60 * 60 * 24;

export async function readOwnTicketId(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE)?.value ?? null;
}

/**
 * The phone number or email this device looked itself up by, to follow a ticket
 * the counter (or another phone) took. Knowing somebody's number is not proof
 * of being them, so it may watch the ticket but not give the place up:
 * `leaveQueue` reads the other cookie only. It holds what was typed, never the
 * ticket id, because the id is what proves a ticket is yours.
 */
const FOLLOW_COOKIE = "bf_queue_follow";

export type Follow = { branchId: string; contact: string };

export async function readFollow(): Promise<Follow | null> {
  const store = await cookies();
  const [branchId, contact] = (store.get(FOLLOW_COOKIE)?.value ?? "").split("|");
  return branchId && contact ? { branchId, contact } : null;
}

const OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
} as const;

/** Only callable from a Server Action — Server Components cannot set cookies. */
export async function rememberOwnTicket(ticketId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, ticketId, OPTIONS);
  store.delete(FOLLOW_COOKIE);
}

/** Server Actions only, as above. */
export async function followContact({ branchId, contact }: Follow): Promise<void> {
  const store = await cookies();
  store.set(FOLLOW_COOKIE, `${branchId}|${contact}`, OPTIONS);
}
