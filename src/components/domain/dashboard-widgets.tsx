"use client";

import Link from "next/link";
import { CalendarDays, CheckCircle2, ListOrdered, Receipt, Users, XCircle } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge, StatusBadge } from "@/components/ui/badge";
import type { Booking, QueueTicket, Sale, StaffMember, StaffStatus } from "@/lib/types";
import { formatCurrency, initials } from "@/lib/utils";

/**
 * The four compact "what's happening right now" cards on the owner
 * dashboard — each just a different list view over data the page already
 * has loaded (queue, bookings, staff, sales), styled to match.
 */

export function TodaysQueueCard({
  tickets,
  avgWaitLabel,
}: {
  tickets: QueueTicket[];
  /** e.g. "~12 min avg wait" — shown next to the title. */
  avgWaitLabel?: string;
}) {
  const rows = tickets
    .filter((t) => t.status === "waiting" || t.status === "in-service" || t.status === "called")
    .slice(0, 5);

  return (
    <Card className="flex flex-col">
      <CardHeader className="mb-3">
        <div className="min-w-0">
          <CardTitle>Today&apos;s Queue</CardTitle>
          {avgWaitLabel && (
            <p className="mt-0.5 text-xs text-[var(--text-faint)]">{avgWaitLabel}</p>
          )}
        </div>
        <Badge variant="success" className="pulse-gold">
          Live
        </Badge>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState
          icon={ListOrdered}
          title="Queue is clear"
          description="Walk-ins will show up here as they check in."
        />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="text-[var(--text-faint)]">{t.number}</span> {t.customerName}
                </p>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {t.serviceNames.join(", ")}
                  {t.status === "waiting" && ` · ~${t.estimatedWaitMins} min`}
                </p>
              </div>
              <StatusBadge status={t.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function TodaysScheduleCard({
  bookings,
  viewAllHref,
}: {
  bookings: Booking[];
  viewAllHref?: string;
}) {
  const rows = [...bookings]
    .filter((b) => b.status !== "cancelled")
    .sort((a, b) => a.time.localeCompare(b.time))
    .slice(0, 5);

  return (
    <Card className="flex flex-col">
      <CardHeader className="mb-3">
        <CardTitle>Today&apos;s Schedule</CardTitle>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="text-xs font-medium text-[var(--gold-soft)] hover:underline"
          >
            View all →
          </Link>
        )}
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No bookings today"
          description="New appointments will show up here."
        />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((b) => (
            <li key={b.id} className="flex items-center gap-3 text-sm">
              <span className="shrink-0 rounded-full bg-[var(--gold)]/12 px-2 py-1 font-display text-xs font-semibold text-[var(--gold-soft)]">
                {b.time}
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)]/15 text-xs font-semibold text-[var(--gold-soft)]">
                {initials(b.customerName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{b.customerName}</p>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {b.serviceNames.join(", ")} · {b.staffName}
                </p>
              </div>
              <StatusBadge status={b.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const STATUS_DOT: Record<StaffStatus, string> = {
  available: "bg-[var(--success)]",
  busy: "bg-[var(--warning)]",
  break: "bg-[var(--info)]",
  "off-duty": "bg-[var(--text-faint)]",
};

export function BarberAvailabilityCard({
  barbers,
  statuses,
  currentCustomerFor,
  viewAllHref,
}: {
  barbers: StaffMember[];
  statuses: Record<string, StaffStatus>;
  currentCustomerFor: (staffId: string) => string | undefined;
  viewAllHref: string;
}) {
  const rows = barbers.slice(0, 5);

  return (
    <Card className="flex flex-col">
      <CardHeader className="mb-3">
        <CardTitle>Barber Availability</CardTitle>
        <Link
          href={viewAllHref}
          className="text-xs font-medium text-[var(--gold-soft)] hover:underline"
        >
          View all →
        </Link>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No barbers yet"
          description="Add staff to see their availability here."
        />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((b) => {
            const status = statuses[b.id] ?? b.status;
            const current = currentCustomerFor(b.id);
            return (
              <li key={b.id} className="flex items-center gap-3 text-sm">
                <div className="relative shrink-0">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--gold)]/15 text-xs font-semibold text-[var(--gold-soft)]">
                    {initials(b.name)}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--bg-card)] ${STATUS_DOT[status]}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{b.name}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {current ? `→ ${current}` : b.specialty}
                  </p>
                </div>
                <StatusBadge status={status} />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function RecentTransactionsCard({
  sales,
  viewAllHref,
}: {
  sales: Sale[];
  viewAllHref: string;
}) {
  const rows = [...sales]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return (
    <Card className="flex flex-col">
      <CardHeader className="mb-3">
        <CardTitle>Recent Transactions</CardTitle>
        <Link
          href={viewAllHref}
          className="text-xs font-medium text-[var(--gold-soft)] hover:underline"
        >
          View all →
        </Link>
      </CardHeader>
      {rows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No sales yet today"
          description="Completed transactions will show up here."
        />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((s) => {
            const summary = s.items[0]
              ? s.items[0].name + (s.items.length > 1 ? ` +${s.items.length - 1} more` : "")
              : "—";
            return (
              <li key={s.id} className="flex items-center gap-3 text-sm">
                {s.voided ? (
                  <XCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.receiptNo}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{summary}</p>
                </div>
                <span
                  className={`shrink-0 font-display text-sm font-semibold ${s.voided ? "text-[var(--text-faint)] line-through" : ""}`}
                >
                  {formatCurrency(s.total)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
