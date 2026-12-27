import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "MYR") {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatPercent(value: number) {
  return `${value.toFixed(0)}%`;
}

export function formatTime(date: string | Date) {
  return new Intl.DateTimeFormat("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(typeof date === "string" ? new Date(date) : date);
}

export function formatDateTime(date: string | Date) {
  return `${formatDate(date)} · ${formatTime(date)}`;
}

/** "5m ago", "3h ago", "2d ago" — falls back to a plain date past a week. */
export function formatRelative(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(d);
}

/** Today's local date as `YYYY-MM-DD` — matches the shape booking/queue dates use. */
export function todayIso(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Compact relative age, e.g. "just now", "12m", "2h 05m". */
export function elapsedSince(from: string | Date): string {
  const start = typeof from === "string" ? new Date(from) : from;
  const mins = Math.max(0, Math.floor((Date.now() - start.getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  return `${h}h ${String(mins % 60).padStart(2, "0")}m`;
}

/**
 * Shorten a name for a public screen — "Daniel Chen" → "Daniel C." — so the
 * lobby TV doesn't broadcast every customer's full name to the room.
 */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Queue order, oldest first. Ticket numbers only ever count up, so they are a
 * safer key than timestamps (seed data and live tickets are stamped in
 * different clocks). Timestamps break ties between different prefixes.
 */
/** How a queue ticket was created, for display — "cashier" covers any
 * staff-entered walk-in/booking check-in (owner included), not just the
 * cashier role, so it reads as the front desk rather than a job title. */
export function queueSourceLabel(source: "qr" | "cashier" | "booking"): string {
  return source === "cashier" ? "Front Desk" : source === "booking" ? "Booking" : "QR";
}

/** Strips everything but digits, so phone numbers typed with different
 * spacing/dashes/country-code prefixes ("012-345 6789" vs "+60123456789")
 * still compare equal. */
export function digitsOf(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export function byQueueOrder(
  a: { number: string; createdAt: string },
  b: { number: string; createdAt: string },
): number {
  const seq = (n: string) => parseInt(n.replace(/\D/g, ""), 10) || 0;
  return seq(a.number) - seq(b.number) || a.createdAt.localeCompare(b.createdAt);
}

/** Short weekday, e.g. "Tue". */
export function formatWeekdayShort(date: string | Date): string {
  return new Intl.DateTimeFormat("en-MY", { weekday: "short" }).format(
    typeof date === "string" ? new Date(date) : date,
  );
}

/** Compact "Tue, 29 Sep" — for a header pill where a full date is too wide. */
export function formatDateCompact(date: string | Date): string {
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(typeof date === "string" ? new Date(date) : date);
}
