"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Scissors,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { QueueSync } from "@/components/domain/queue-sync";
import { StepIndicator } from "@/components/domain/step-indicator";
import { bookAppointment } from "@/lib/bookings/actions";
import { TIME_SLOTS } from "@/lib/mock/data";
import { placeholderBranch } from "@/lib/branches/placeholder";
import { useAppStore } from "@/lib/store/app-store";
import { isActingBarber } from "@/lib/auth/roles";
import { useNow } from "@/hooks/use-now";
import {
  closingMins,
  hhmmToMins,
  isRosteredOn,
  localIso,
  minsOfDay,
  openingMins,
  rosterFor,
} from "@/lib/roster";
import { cn, formatCurrency, formatDate, initials } from "@/lib/utils";
import { toast } from "sonner";

const STEPS = ["Details", "Date & Time", "Service", "Barber", "Confirm"];

function getNextDays(count: number) {
  const days: { iso: string; label: string; weekday: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    days.push({
      iso: localIso(d),
      label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatDate(d),
      weekday: d.toLocaleDateString("en-MY", { weekday: "short" }),
    });
  }
  return days;
}

function BookingWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const paramBranchId = params.get("branch");

  const addBooking = useAppStore((s) => s.addBooking);
  const setTrackingTicketId = useAppStore((s) => s.setTrackingTicketId);
  const setTrackingBookingId = useAppStore((s) => s.setTrackingBookingId);
  const BRANCHES = useAppStore((s) => s.branches);
  const SERVICES = useAppStore((s) => s.services);
  const STAFF = useAppStore((s) => s.staff);
  const bookings = useAppStore((s) => s.bookings);
  const now = useNow();

  const [branchId, setBranchId] = useState(
    paramBranchId ?? BRANCHES[0]?.id ?? "b1",
  );
  const branch = BRANCHES.find((b) => b.id === branchId) ?? placeholderBranch(branchId);
  const branchBarbers = STAFF.filter(
    (s) => isActingBarber(s) && s.branchId === branch.id && s.active,
  );
  const roster = useAppStore((s) => s.roster);
  const leaves = useAppStore((s) => s.leaves);
  const opsRules = useAppStore((s) => s.opsRules);
  const days = useMemo(
    () => getNextDays(opsRules.advanceDays),
    [opsRules.advanceDays],
  );
  const step_ = opsRules.slotInterval;
  const slots = useMemo(() => {
    const first = hhmmToMins(TIME_SLOTS[0]);
    const last = hhmmToMins(TIME_SLOTS[TIME_SLOTS.length - 1]);
    const out: string[] = [];
    for (let m = first; m <= last; m += step_) {
      out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
    }
    return out;
  }, [step_]);

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [date, setDate] = useState(days[0]?.iso ?? "");
  // Only barbers actually working that day (not on rest day or leave).
  const barbers = branchBarbers.filter((b) =>
    isRosteredOn(roster, leaves, b.id, date),
  );
  const [time, setTime] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [barberMode, setBarberMode] = useState<"any" | "preferred">("any");
  const [preferredStaffId, setPreferredStaffId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // The layout keeps the store's selected branch live; a different branch
  // picked here needs its own taken slots.
  const selectedBranchId = useAppStore((s) => s.branchId);

  const service = SERVICES.find((s) => s.id === serviceId);
  const staff =
    barberMode === "preferred" && preferredStaffId
      ? STAFF.find((s) => s.id === preferredStaffId)
      : null;

  // A slot is only offered if the shop is open, it hasn't passed, at least one
  // rostered barber is working then, and they aren't all already booked.
  const takenSlots = (() => {
    const open = openingMins(branch);
    const close = closingMins(branch);
    const today = now ? localIso(now) : "";
    const nowMins = now ? minsOfDay(now) : -1;
    const blocked = new Set<string>();
    for (const slot of slots) {
      const start = hhmmToMins(slot);
      const working = branchBarbers.filter((b) => {
        if (!isRosteredOn(roster, leaves, b.id, date)) return false;
        const day = rosterFor(roster, b.id, date);
        return !!day && start >= hhmmToMins(day.start) && start + step_ <= hhmmToMins(day.end);
      });
      const booked = bookings.filter(
        (b) =>
          b.branchId === branch.id &&
          b.date === date &&
          b.time === slot &&
          (b.status === "confirmed" || b.status === "checked-in"),
      ).length;
      const past = date === today && start <= nowMins;
      if (start < open || start + step_ > close || past || working.length === 0 || booked >= working.length) {
        blocked.add(slot);
      }
    }
    return blocked;
  })();

  function canProceed() {
    if (step === 0)
      return (
        name.trim().length >= 2 &&
        phone.trim().length >= 8 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      );
    if (step === 1) return !!date && !!time && !takenSlots.has(time);
    if (step === 2) return !!serviceId;
    if (step === 3) {
      if (barberMode === "preferred" && barbers.length > 0) {
        return barbers.some((b) => b.id === preferredStaffId);
      }
      return true;
    }
    return true;
  }

  async function handleConfirm() {
    if (!service || submitting) return;

    // The server re-checks the slot at the moment of booking — the barber may
    // have been taken while this form was open.
    setSubmitting(true);
    const result = await bookAppointment({
      branchId: branch.id,
      name,
      phone,
      email,
      serviceIds: [service.id],
      staffId: staff?.id ?? null,
      date,
      time,
      gracePeriodMins: opsRules.gracePeriodMins,
    }).catch(() => null);
    setSubmitting(false);
    if (!result?.ok) {
      toast.error("Couldn't book that time", {
        description:
          result?.error ?? "Check your connection and try again",
      });
      return;
    }

    addBooking(result.data.booking);

    // No queue ticket yet: it's created when the counter checks them in, so a
    // booking for next week doesn't sit in today's line.
    setTrackingTicketId(null);
    setTrackingBookingId(result.data.booking.id);

    // Deliberately generic: a phone number isn't proof of identity, so the
    // name and tier of whoever it matches must not be read back to a stranger.
    // A returning customer is recognised by the server from their phone or
    // email, so their membership pricing carries through to checkout.
    if (result.data.member) {
      toast.success("Member pricing applied", {
        description: "The counter will confirm your membership",
      });
    }
    toast.success("Booking confirmed!", {
      description: `${formatDate(date)} at ${time} · ${branch.name}`,
    });
    setConfirmed(true);
  }

  if (confirmed && service) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-6 py-4 text-center"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--success)]/15">
          <Check className="h-8 w-8 text-[var(--success)]" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">You&apos;re Booked!</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {service.name} · {formatDate(date)} at {time}
          </p>
        </div>
        <Card className="p-4 text-left text-sm">
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Location</span>
              <span>{branch.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Barber</span>
              <span>{staff?.name ?? "Any Barber"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Total</span>
              <span className="font-semibold text-[var(--gold-soft)]">
                {formatCurrency(service.price)}
              </span>
            </div>
          </div>
        </Card>
        <div className="space-y-3">
          <Button className="w-full" size="lg" onClick={() => router.push("/customer/tracking")}>
            Track Appointment
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/customer/home">Back to Home</Link>
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      {branch.id !== selectedBranchId && (
        <QueueSync scope="public" branchId={branch.id} bookings />
      )}
      <Link
        href={paramBranchId ? `/customer/shop/${branch.id}` : "/customer/home"}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" /> {paramBranchId ? branch.name : "Home"}
      </Link>

      <div>
        <h1 className="font-display text-xl font-bold">Book Appointment</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Reserve your slot · {opsRules.gracePeriodMins} min grace period
        </p>
      </div>

      <StepIndicator steps={STEPS} current={step} />

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.25 }}
        >
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="bk-branch">Shop</Label>
                <Select
                  id="bk-branch"
                  value={branchId}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setBarberMode("any");
                    setPreferredStaffId(null);
                    setTime("");
                  }}
                  className="mt-1"
                >
                  {BRANCHES.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.city}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="bk-name">Your Name</Label>
                <Input
                  id="bk-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                />
              </div>
              <div>
                <Label htmlFor="bk-phone">Mobile Number</Label>
                <Input
                  id="bk-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+60 12-345 6789"
                />
              </div>
              <div>
                <Label htmlFor="bk-email">Email (required for your receipt)</Label>
                <Input
                  id="bk-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                />
                <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                  We email your receipt after your visit — we don&apos;t print at
                  the counter, so this is needed to confirm your booking.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label>Date</Label>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {days.map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => {
                        setDate(d.iso);
                        setTime("");
                      }}
                      className={cn(
                        "shrink-0 rounded-2xl border px-3 py-2 text-center transition",
                        date === d.iso
                          ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                          : "border-[var(--border)] hover:border-[var(--gold-dim)]",
                      )}
                    >
                      <p className="text-[10px] uppercase text-[var(--text-faint)]">
                        {d.weekday}
                      </p>
                      <p className="text-sm font-medium">{d.label}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>Time</Label>
                <div className="grid grid-cols-4 gap-2">
                  {slots.map((slot) => {
                    const taken = takenSlots.has(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => setTime(slot)}
                        className={cn(
                          "rounded-xl py-2 text-xs font-medium transition",
                          taken && "cursor-not-allowed opacity-30 line-through",
                          time === slot
                            ? "bg-[var(--gold)] text-[var(--on-gold)]"
                            : "bg-[var(--bg-muted)] hover:bg-[var(--bg-hover)]",
                        )}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-2">
              {SERVICES.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setServiceId(svc.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition",
                    serviceId === svc.id
                      ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                      : "border-[var(--border)] hover:border-[var(--gold-dim)]",
                  )}
                >
                  <Scissors className="h-5 w-5 shrink-0 text-[var(--gold-soft)]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{svc.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {svc.durationMins} min
                    </p>
                  </div>
                  <span className="font-semibold text-[var(--gold-soft)]">
                    {formatCurrency(svc.price)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBarberMode("any");
                    setPreferredStaffId(null);
                  }}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition",
                    barberMode === "any"
                      ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                      : "border-[var(--border)]",
                  )}
                >
                  <Users className="mb-2 h-5 w-5 text-[var(--gold-soft)]" />
                  <p className="font-medium">Any Barber</p>
                </button>
                <button
                  type="button"
                  onClick={() => setBarberMode("preferred")}
                  disabled={barbers.length === 0}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition disabled:opacity-40",
                    barberMode === "preferred"
                      ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                      : "border-[var(--border)]",
                  )}
                >
                  <User className="mb-2 h-5 w-5 text-[var(--gold-soft)]" />
                  <p className="font-medium">Preferred</p>
                </button>
              </div>
              {barberMode === "preferred" &&
                barbers.map((barber) => (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => setPreferredStaffId(barber.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border p-3 text-left",
                      preferredStaffId === barber.id
                        ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                        : "border-[var(--border)]",
                    )}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--gold)]/20 font-display text-sm font-semibold text-[var(--gold-soft)]">
                      {initials(barber.name)}
                    </div>
                    <div>
                      <p className="font-medium">{barber.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {barber.specialty}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          )}

          {step === 4 && service && (
            <Card className="p-4">
              <CardHeader className="mb-3">
                <CardTitle>Booking Summary</CardTitle>
              </CardHeader>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--gold-soft)]" />
                  <span>
                    {formatDate(date)} at {time}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Scissors className="h-4 w-4 text-[var(--gold-soft)]" />
                  <span>{service.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-[var(--gold-soft)]" />
                  <span>{staff?.name ?? "Any Barber"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[var(--gold-soft)]" />
                  <span>{service.durationMins} min · {branch.name}</span>
                </div>
                <div className="border-t border-[var(--border)] pt-3 flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="text-[var(--gold-soft)]">
                    {formatCurrency(service.price)}
                  </span>
                </div>
              </div>
            </Card>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-20 -mx-4 mt-2 border-t border-[var(--border)] bg-[var(--bg)]/92 px-4 pb-3 pt-3 backdrop-blur-lg lg:bottom-4 lg:rounded-2xl lg:border">
        <div className="flex gap-3">
          {step > 0 && (
            <Button variant="outline" className="flex-1" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button
              className="flex-1"
              disabled={!canProceed()}
              onClick={() => setStep((s) => s + 1)}
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button className="flex-1" disabled={!canProceed() || submitting} onClick={handleConfirm}>
              Confirm Booking
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-8">
          <div className="skeleton h-8 w-48" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-32 w-full" />
        </div>
      }
    >
      <BookingWizard />
    </Suspense>
  );
}
