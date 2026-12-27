"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Scissors,
  User,
  Phone,
  Mail,
  Users,
  QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { StepIndicator } from "@/components/domain/step-indicator";
import { joinQueue } from "@/lib/queue/actions";
import { QueueSync } from "@/components/domain/queue-sync";
import { placeholderBranch } from "@/lib/branches/placeholder";
import { useAppStore } from "@/lib/store/app-store";
import { isActingBarber } from "@/lib/auth/roles";
import { closingMins, minsOfDay, openingMins } from "@/lib/roster";
import { cn, formatCurrency, initials } from "@/lib/utils";
import { toast } from "sonner";

const STEPS = ["Your details", "Services", "Barber"];

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8;
}

function QueueWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const fromQr = params.get("source") === "qr";

  const maxWaitMins = useAppStore((s) => s.opsRules.maxWaitMins);
  const branches = useAppStore((s) => s.branches);
  const services = useAppStore((s) => s.services);
  const staff = useAppStore((s) => s.staff);
  const addQueueTicket = useAppStore((s) => s.addQueueTicket);
  const setTrackingTicketId = useAppStore((s) => s.setTrackingTicketId);
  const setBranchId = useAppStore((s) => s.setBranchId);
  const selectedBranchId = useAppStore((s) => s.branchId);
  // The URL's own branch wins; falling back to a hardcoded demo id would
  // silently put a visitor who opened this page with no branch in the link
  // into the wrong tenant's queue. The store's already-selected branch (set
  // by wherever they actually came from) is the only sane fallback.
  const branchIdParam = params.get("branch") ?? selectedBranchId;

  const branch =
    branches.find((b) => b.id === branchIdParam) ?? placeholderBranch(branchIdParam);
  const branchBarbers = staff.filter(
    (s) => isActingBarber(s) && s.branchId === branch.id && s.active,
  );
  // Only barbers who've clocked in can be picked for a walk-in.
  const barbers = branchBarbers.filter((s) => s.status !== "off-duty");

  const [step, setStep] = useState(0);
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [barberMode, setBarberMode] = useState<"any" | "preferred">("any");
  const [preferredStaffId, setPreferredStaffId] = useState<string | null>(null);

  const selectedServices = useMemo(
    () => services.filter((s) => serviceIds.includes(s.id)),
    [serviceIds, services],
  );

  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
  const totalDuration = selectedServices.reduce(
    (sum, s) => sum + s.durationMins,
    0,
  );
  // One estimate, used in the summary and written onto the ticket, so the
  // number the customer sees here matches the one on the tracking screen.
  // Fewer barbers on shift than the shop normally runs means a longer line.
  const staffingFactor =
    barbers.length > 0 && barbers.length < branchBarbers.length
      ? branchBarbers.length / barbers.length
      : 1;
  const estWaitMins =
    Math.round(branch.avgWaitMins * staffingFactor) +
    Math.min(serviceIds.length * 4, 16);

  // Email is mandatory — we no longer print receipts, so it's the only way
  // to get the customer their receipt. Phone stays optional, for the shop to
  // reach them about their spot in the queue.
  const contactOk =
    isValidEmail(email) && (phone.trim().length === 0 || isValidPhone(phone));

  function toggleService(id: string) {
    setServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  // Walk-ins only make sense while the shop is open and there is still time to
  // be served: a haircut started at closing time isn't a queue spot.
  function closedReason(now: Date, needMins = 0): string | null {
    const mins = minsOfDay(now);
    const open = openingMins(branch);
    const close = closingMins(branch);
    const hhmm = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    if (mins < open) return `${branch.name} opens at ${hhmm(open)}.`;
    if (mins >= close) return `${branch.name} is closed for today (closed ${hhmm(close)}).`;
    if (needMins > 0 && mins + needMins > close) {
      return `There isn't enough time left before closing at ${hhmm(close)} — try tomorrow or book a slot.`;
    }
    return null;
  }
  const [loadedAt] = useState(() => new Date());
  const closedNow = closedReason(loadedAt);

  function canProceed() {
    if (step === 0) return name.trim().length >= 2 && contactOk;
    if (step === 1) return serviceIds.length > 0;
    if (step === 2) {
      if (barberMode === "preferred" && barbers.length > 0) {
        return preferredStaffId !== null;
      }
      return true;
    }
    return false;
  }

  async function handleSubmit() {
    if (joining) return;
    if (!contactOk) {
      toast.error("A valid email is required for your receipt");
      return;
    }

    const closed = closedReason(new Date(), estWaitMins + totalDuration);
    if (closed) {
      toast.error("We can't add you to today's queue", { description: closed });
      return;
    }

    // The server issues the ticket and its number, and is where "one spot per
    // person" is enforced — this device only ever sees a masked queue.
    setJoining(true);
    const result = await joinQueue({
      branchId: branch.id,
      name,
      phone,
      email,
      serviceIds,
      preferredStaffId: barberMode === "preferred" ? preferredStaffId : null,
      estimatedWaitMins: estWaitMins,
    }).catch(() => null);
    setJoining(false);

    if (!result?.ok) {
      const duplicate = result?.duplicate;
      // Only this device's own ticket may be reopened. Anyone else typing a
      // stored email or phone must not be handed that person's tracking view.
      if (duplicate?.own) {
        toast.message(`You're already in the queue — ticket ${duplicate.number}`);
        router.push("/customer/tracking");
      } else if (duplicate) {
        toast.error("Already in the queue with these details", {
          description:
            "If that's you, reopen the page on the phone you joined with, or ask at the counter.",
        });
      } else {
        toast.error("We couldn't add you to the queue", {
          description: result?.error ?? "Check your connection and try again",
        });
      }
      return;
    }

    const { ticket } = result.data;
    const { number } = ticket;
    // A returning customer who joins on their own phone is recognised by the
    // server — matched by phone or email, not asked to "log in".
    const { member } = result.data;

    addQueueTicket(ticket);
    setTrackingTicketId(ticket.id);
    setBranchId(branch.id);
    // Deliberately generic: a phone number isn't proof of identity, so the
    // name and tier of whoever it matches must not be read back to a stranger.
    if (member) {
      toast.success("Member pricing applied", {
        description: "The counter will confirm your membership",
      });
    }
    toast.success("You're in the queue!", {
      description: `Ticket ${number} · ~${ticket.estimatedWaitMins} min wait`,
    });
    router.push("/customer/tracking");
  }

  return (
    <div className="space-y-6">
      {/* The layout follows the selected branch; this one may be another. */}
      {branch.id !== selectedBranchId && <QueueSync scope="public" branchId={branch.id} />}
      <Link
        href={`/customer/shop/${branch.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" /> {branch.name}
      </Link>

      <div>
        <div className="mb-1 flex items-center gap-2">
          {fromQr && <QrCode className="h-4 w-4 text-[var(--gold-soft)]" />}
          <h1 className="font-display text-xl font-bold">Join Queue</h1>
        </div>
        <p className="text-sm text-[var(--text-muted)]">
          {fromQr
            ? "Welcome — enter your details to get a queue number"
            : "Walk-in · get your number in seconds"}
        </p>
      </div>

      <StepIndicator steps={STEPS} current={step} />

      <motion.div
        key={step}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
      >
        {step === 0 && (
            <div className="space-y-4">
              {closedNow && (
                <p className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-4 py-3 text-sm text-[var(--text-muted)]">
                  {closedNow} You can still{" "}
                  <Link
                    href={`/customer/booking?branch=${branch.id}`}
                    className="font-medium text-[var(--gold-soft)] underline"
                  >
                    book an appointment
                  </Link>
                  .
                </p>
              )}
              <div>
                <Label htmlFor="name">Your Name</Label>
                <Input
                  id="name"
                  placeholder="e.g. Ahmad Ibrahim"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <Label htmlFor="email">
                  <Mail className="mr-1 inline h-3.5 w-3.5" />
                  Email (required)
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                  We&apos;ll email your receipt here — we don&apos;t print at
                  the counter.
                </p>
              </div>

              <div>
                <Label htmlFor="phone">
                  <Phone className="mr-1 inline h-3.5 w-3.5" />
                  Phone (optional)
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+60 12-345 6789"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <p className="mt-1.5 text-xs text-[var(--text-faint)]">
                  So the shop can reach you about your spot in line.
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm text-[var(--text-muted)]">
                Select one or more services
              </p>
              {services.map((service) => {
                const selected = serviceIds.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => toggleService(service.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition",
                      selected
                        ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                        : "border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--gold-dim)]",
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        selected
                          ? "bg-[var(--gold)] text-[var(--on-gold)]"
                          : "bg-[var(--bg-muted)] text-[var(--text-muted)]",
                      )}
                    >
                      {selected ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Scissors className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{service.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {service.durationMins} min · {service.category}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold text-[var(--gold-soft)]">
                      {formatCurrency(service.price)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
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
                      : "border-[var(--border)] hover:border-[var(--gold-dim)]",
                  )}
                >
                  <Users className="mb-2 h-5 w-5 text-[var(--gold-soft)]" />
                  <p className="font-medium">Any Barber</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Fastest available
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setBarberMode("preferred")}
                  disabled={barbers.length === 0}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition disabled:opacity-40",
                    barberMode === "preferred"
                      ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                      : "border-[var(--border)] hover:border-[var(--gold-dim)]",
                  )}
                >
                  <User className="mb-2 h-5 w-5 text-[var(--gold-soft)]" />
                  <p className="font-medium">Preferred</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Pick your barber
                  </p>
                </button>
              </div>

              {barberMode === "preferred" && barbers.length > 0 && (
                <div className="space-y-2">
                  {barbers.map((barber) => (
                    <button
                      key={barber.id}
                      type="button"
                      onClick={() => setPreferredStaffId(barber.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition",
                        preferredStaffId === barber.id
                          ? "border-[var(--gold)]/50 bg-[var(--gold)]/10"
                          : "border-[var(--border)] hover:border-[var(--gold-dim)]",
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

              {barbers.length === 0 && (
                <p className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3 py-2 text-xs text-[var(--warning)]">
                  No barber is on shift right now. You can still join the line —
                  you&apos;ll be seated when one starts.
                </p>
              )}

              <Card className="space-y-2 p-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--text-muted)]">Name</span>
                  <span className="text-right">{name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--text-muted)]">Receipt to</span>
                  <span className="text-right">{email}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--text-muted)]">Services</span>
                  <span className="text-right">
                    {selectedServices.map((s) => s.name).join(", ")}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--text-muted)]">Total</span>
                  <span className="text-right">
                    {formatCurrency(totalPrice)} · {totalDuration} min
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-t border-[var(--border)] pt-2">
                  <span className="text-[var(--text-muted)]">Est. wait</span>
                  <span className="font-semibold text-[var(--gold-soft)]">
                    ~{estWaitMins} min
                  </span>
                </div>
                {estWaitMins > maxWaitMins && (
                  <p className="text-xs text-[var(--warning)]">
                    It&apos;s busy right now — you may prefer to book a later
                    time instead.
                  </p>
                )}
              </Card>
            </div>
          )}
      </motion.div>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-20 -mx-4 mt-2 border-t border-[var(--border)] bg-[var(--bg)]/92 px-4 pb-3 pt-3 backdrop-blur-lg lg:bottom-4 lg:rounded-2xl lg:border">
        {step === 1 && (
          <div className="mb-2.5 flex items-center justify-between text-sm">
            <span className="text-[var(--text-muted)]">
              {serviceIds.length} selected
            </span>
            <span className="font-semibold text-[var(--gold-soft)]">
              {formatCurrency(totalPrice)}
              {totalDuration > 0 && ` · ${totalDuration} min`}
            </span>
          </div>
        )}
        <div className="flex gap-3">
          {step > 0 && (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setStep((s) => s - 1)}
            >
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
            <Button
              className="flex-1"
              disabled={!canProceed()}
              onClick={handleSubmit}
            >
              Get Queue Number
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function QueuePage() {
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
      <QueueWizard />
    </Suspense>
  );
}
