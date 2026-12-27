"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarClock, Clock, QrCode, Ticket, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QueueSync } from "@/components/domain/queue-sync";
import { StatusBadge } from "@/components/ui/badge";
import { useDeviceProfile } from "@/lib/customers/device";
import { findMyTicket } from "@/lib/queue/actions";
import { useAppStore } from "@/lib/store/app-store";

/**
 * QR deep link. The customer has scanned the shop code — let them choose
 * between joining the walk-in queue now or booking a later slot, rather
 * than assuming a walk-in.
 */
export default function JoinBranchPage() {
  const params = useParams<{ branchId: string }>();
  const branches = useAppStore((s) => s.branches);
  const setBranchId = useAppStore((s) => s.setBranchId);
  const graceMins = useAppStore((s) => s.opsRules.gracePeriodMins);
  // No fallback to branches[0]: that could be left over from a different
  // shop's QR scanned earlier in this browser, and this one hasn't loaded
  // yet. Undefined here just means "still opening", never "assume someone
  // else's branch".
  const branch = branches.find((b) => b.id === params.branchId);

  useEffect(() => {
    if (branch) setBranchId(branch.id);
  }, [branch, setBranchId]);

  // The number this phone already holds here. One the counter registered is
  // found by the phone number this device remembers, with nothing to type.
  const { phone } = useDeviceProfile();
  const lineLength = useAppStore(
    (s) => s.queue.filter((q) => q.branchId === params.branchId).length,
  );
  const tracked = useAppStore((s) => s.queue.find((q) => q.id === s.trackingTicketId));
  const addQueueTicket = useAppStore((s) => s.addQueueTicket);
  const setTrackingTicketId = useAppStore((s) => s.setTrackingTicketId);
  const mine =
    tracked?.branchId === params.branchId &&
    ["waiting", "called", "in-service"].includes(tracked.status)
      ? tracked
      : null;
  const holding = !!mine;
  useEffect(() => {
    if (!phone || holding) return;
    let current = true;
    void findMyTicket(params.branchId, phone)
      .then((result) => {
        if (!current || !result.ok) return;
        addQueueTicket(result.data.ticket);
        setTrackingTicketId(result.data.ticket.id);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [phone, holding, params.branchId, lineLength, addQueueTicket, setTrackingTicketId]);

  return (
    <div className="app-bg flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      {/* By the id in the link: the branch itself arrives with this sync. */}
      <QueueSync scope="public" branchId={branch?.id ?? params.branchId} />
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-mark.png"
          alt="BarberFlow"
          className="mx-auto mb-5 h-16 w-16 object-contain"
        />
        <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-soft)]">
          BarberFlow
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold">
          {branch?.name ?? "Opening…"}
        </h1>
        <p className="mt-2 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
          <QrCode className="h-4 w-4 text-[var(--gold-soft)]" />
          Checked in by QR
        </p>

        {branch && (
          <div className="mt-4 flex items-center justify-center gap-4 text-xs text-[var(--text-faint)]">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {branch.queueCount} in queue
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> ~{branch.avgWaitMins} min wait
            </span>
          </div>
        )}

        {mine && (
          <div className="hero-surface mt-6 rounded-3xl bg-[var(--hero-bg)] px-4 py-6 text-[var(--hero-text)]">
            <p className="text-sm text-[var(--hero-text-muted)]">You&apos;re in the queue</p>
            <p className="gold-text mt-1 font-display text-5xl font-bold">{mine.number}</p>
            <div className="mt-3 flex justify-center">
              <StatusBadge status={mine.status} />
            </div>
          </div>
        )}

        <div className="mt-8 space-y-3">
          {mine ? (
            <Button asChild size="xl" className="w-full">
              <Link href="/customer/tracking">
                <Ticket className="h-5 w-5" />
                See my place in line
              </Link>
            </Button>
          ) : (
            <Button asChild size="xl" className="w-full">
              <Link href={`/customer/queue?branch=${branch?.id ?? params.branchId}&source=qr`}>
                <Ticket className="h-5 w-5" />
                Join the walk-in queue
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" size="xl" className="w-full">
            <Link href={`/customer/booking?branch=${branch?.id ?? params.branchId}`}>
              <CalendarClock className="h-5 w-5" />
              Book a later appointment
            </Link>
          </Button>
        </div>

        {!mine && (
          <Link
            href={`/customer/queue?branch=${branch?.id ?? params.branchId}&source=qr`}
            className="mt-5 inline-block py-2 text-sm font-semibold text-[var(--gold-soft)] underline"
          >
            Registered at the counter? See my number
          </Link>
        )}

        <p className="mt-6 text-xs text-[var(--text-faint)]">
          Walk-in keeps your spot in today&apos;s line. Booking reserves a set
          time with a {graceMins}-minute grace period.
        </p>
      </div>
    </div>
  );
}
