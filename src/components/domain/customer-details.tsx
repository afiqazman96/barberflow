"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Crown, Loader2, Mail, Phone, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { recognisePhone } from "@/lib/customers/actions";
import {
  forgetDeviceProfile,
  saveDeviceProfile,
  useDeviceProfile,
} from "@/lib/customers/device";
import { findMyTicket } from "@/lib/queue/actions";
import { requestQueueRefetch } from "@/lib/queue/client";
import { useAppStore } from "@/lib/store/app-store";
import type { QueueTicket } from "@/lib/types";
import { phoneKeyOf } from "@/lib/utils";

const MIN_PHONE_DIGITS = 9;
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

type Recognised = Awaited<ReturnType<typeof recognisePhone>>;

const TIER_NAME = { silver: "Silver", gold: "Gold", platinum: "Platinum" } as const;

const STRANGER: Recognised = {
  known: false,
  hasEmail: false,
  membership: "none",
  inLine: false,
};

/**
 * The customer's own details on the QR and booking forms. The phone number
 * comes first: if the shop already has it, nothing else needs filling in.
 */
export function useCustomerDetails(branchId: string) {
  const device = useDeviceProfile();
  // Null means untouched, so what this phone remembers shows through.
  const [typed, setTyped] = useState<{
    phone: string | null;
    name: string | null;
    email: string | null;
  }>({ phone: null, name: null, email: null });
  const [answer, setAnswer] = useState<({ key: string } & Recognised) | null>(null);
  // Asked again whenever the line changes: the counter may be registering them
  // while they have this screen open.
  const lineLength = useAppStore(
    (s) => s.queue.filter((q) => q.branchId === branchId).length,
  );
  const [otherEmail, setOtherEmail] = useState(false);

  const phone = typed.phone ?? device.phone ?? "";
  const phoneKey = phoneKeyOf(phone);
  const phoneOk = phoneKey.length >= MIN_PHONE_DIGITS;
  // The remembered name and email belong to the remembered number only.
  const sameAsDevice = !!device.phone && phoneKeyOf(device.phone) === phoneKey;
  const name = typed.name ?? (sameAsDevice ? device.name : "") ?? "";
  const email = typed.email ?? (sameAsDevice ? device.email : "") ?? "";

  const key = `${branchId}:${phoneKey}`;
  useEffect(() => {
    if (!phoneOk || !branchId) return;
    let current = true;
    const timer = setTimeout(async () => {
      // Offline, or the lookup failed: show the full form instead.
      const found = await recognisePhone(branchId, phoneKey).catch(() => null);
      if (current) setAnswer({ key, ...(found ?? STRANGER) });
    }, 450);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [branchId, key, phoneKey, phoneOk, lineLength]);

  const found = answer?.key === key ? answer : null;
  const checking = phoneOk && !found;
  const known = !!found?.known;
  const askName = !!found && !known;
  const askEmail = !!found && (!known || !found.hasEmail || otherEmail);

  return {
    phone,
    name,
    email,
    phoneOk,
    checking,
    known,
    askName,
    askEmail,
    membership: found?.membership ?? "none",
    /** Already holding a number today, from the counter or another phone. */
    inLine: !!found?.inLine,
    rememberedName: sameAsDevice ? device.name : undefined,
    remembered: typed.phone === null && !!device.phone,
    ready:
      phoneOk &&
      !!found &&
      (!askName || name.trim().length >= 2) &&
      (!askEmail || isEmail(email)),
    /** Blank where the shop's own record is to be used. */
    contact: {
      phone,
      name: askName ? name.trim() : "",
      email: askEmail ? email.trim() : "",
    },
    set: (patch: Partial<typeof typed>) => setTyped((t) => ({ ...t, ...patch })),
    useOtherEmail: () => {
      setOtherEmail(true);
      setTyped((t) => ({ ...t, email: "" }));
    },
    /** Call once they are in the line or booked. */
    remember: () =>
      saveDeviceProfile({
        phone,
        // A different number is a different person: don't keep the old name.
        name: askName ? name.trim() : sameAsDevice ? device.name : undefined,
        email: askEmail ? email.trim() : sameAsDevice ? device.email : undefined,
        membership: found?.membership ?? "none",
      }),
    forget: () => {
      forgetDeviceProfile();
      setOtherEmail(false);
      setTyped({ phone: "", name: "", email: "" });
    },
  };
}

export type CustomerDetails = ReturnType<typeof useCustomerDetails>;

/** Puts the customer's own ticket on this phone's screens, straight away. */
export function useShowMyTicket() {
  const router = useRouter();
  const addQueueTicket = useAppStore((s) => s.addQueueTicket);
  const setTrackingTicketId = useAppStore((s) => s.setTrackingTicketId);
  const setBranchId = useAppStore((s) => s.setBranchId);
  return (ticket: QueueTicket) => {
    addQueueTicket(ticket);
    setTrackingTicketId(ticket.id);
    setBranchId(ticket.branchId);
    requestQueueRefetch();
    router.push("/customer/tracking");
  };
}

/** "The counter has already registered you": opens that number here. */
export function AlreadyInLine({
  details,
  branchId,
}: {
  details: CustomerDetails;
  branchId: string;
}) {
  const [opening, setOpening] = useState(false);
  const show = useShowMyTicket();

  async function open() {
    if (opening) return;
    setOpening(true);
    const result = await findMyTicket(branchId, details.phone).catch(() => null);
    setOpening(false);
    if (!result?.ok) {
      toast.error("Couldn't open your number", {
        description: result?.error ?? "Check your connection and try again",
      });
      return;
    }
    details.remember();
    show(result.data.ticket);
  }

  return (
    <Button className="w-full" size="lg" loading={opening} onClick={open}>
      <Ticket className="h-5 w-5" />
      See my queue number
    </Button>
  );
}

export function CustomerDetailsFields({
  details,
  forQueue = false,
}: {
  details: CustomerDetails;
  /** On the queue form, someone already in line needs nothing filled in. */
  forQueue?: boolean;
}) {
  const { known, checking, rememberedName, membership } = details;
  const inLine = forQueue && details.inLine;
  const askName = details.askName && !inLine;
  const askEmail = details.askEmail && !inLine;

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="cd-phone">
          <Phone className="mr-1 inline h-3.5 w-3.5" />
          Phone number
        </Label>
        <div className="relative">
          <Input
            id="cd-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="012-345 6789"
            value={details.phone}
            onChange={(e) => details.set({ phone: e.target.value })}
            className="pr-10"
          />
          {checking && (
            <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--gold-soft)]" />
          )}
        </div>
        {!known && !inLine && (
          <p aria-live="polite" className="mt-1.5 text-xs text-[var(--text-faint)]">
            {checking
              ? "Checking if you've been here before…"
              : askName
                ? "First time with this number. Fill this in once and we'll know you next time."
                : "Been here before? We'll find you by your number."}
          </p>
        )}
      </div>

      {(known || inLine) && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[var(--success)]/30 bg-[var(--success)]/10 p-4"
        >
          <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--success)]" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              Welcome back{rememberedName ? `, ${rememberedName}` : ""}!
            </p>
            {membership !== "none" && (
              <p className="mt-1 flex items-center gap-1.5 font-semibold text-[var(--gold-soft)]">
                <Crown className="h-4 w-4 shrink-0" />
                {TIER_NAME[membership]} member · member prices apply
              </p>
            )}
            <p className="mt-0.5 text-[var(--text-muted)]">
              {inLine
                ? "You're already registered in today's queue. No need to join again."
                : askEmail
                  ? "We have your details. Just tell us where to send the receipt."
                  : "We have your details, so there's nothing else to fill in."}
            </p>
            {!askEmail && !inLine && (
              <button
                type="button"
                onClick={details.useOtherEmail}
                className="mt-1.5 py-1 text-xs font-semibold text-[var(--gold-soft)] underline"
              >
                Send the receipt to a different email
              </button>
            )}
          </div>
        </div>
      )}

      {askName && (
        <div>
          <Label htmlFor="cd-name">Your name</Label>
          <Input
            id="cd-name"
            autoComplete="name"
            placeholder="e.g. Ahmad Ibrahim"
            value={details.name}
            onChange={(e) => details.set({ name: e.target.value })}
          />
        </div>
      )}

      {askEmail && (
        <div>
          <Label htmlFor="cd-email">
            <Mail className="mr-1 inline h-3.5 w-3.5" />
            Email for your receipt
          </Label>
          <Input
            id="cd-email"
            type="email"
            autoComplete="email"
            placeholder="you@email.com"
            value={details.email}
            onChange={(e) => details.set({ email: e.target.value })}
          />
          <p className="mt-1.5 text-xs text-[var(--text-faint)]">
            We email the receipt after your visit. The counter doesn&apos;t print one.
          </p>
        </div>
      )}

      {details.remembered && (
        <button
          type="button"
          onClick={details.forget}
          className="py-1 text-xs font-medium text-[var(--text-muted)] underline"
        >
          Not you? Use another number
        </button>
      )}
    </div>
  );
}
