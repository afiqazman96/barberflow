"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  MapPin,
  Clock,
  Users,
  ChevronRight,
  Sparkles,
  CalendarClock,
  Armchair,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { useAppStore } from "@/lib/store/app-store";
import { cn } from "@/lib/utils";

export default function CustomerHomePage() {
  const BRANCHES = useAppStore((s) => s.branches);
  const shopName = useAppStore((s) => s.businessProfile.name);
  return (
    <div className="space-y-6">
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-mark.png"
          alt="BarberFlow"
          className="mx-auto mb-4 h-14 w-14 object-contain"
        />
        <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gold-soft)]">
          BarberFlow
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight">
          Find your <span className="gold-text">fade</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Walk in or book ahead — real-time queue at every shop
        </p>
      </motion.header>

      <div className="flex items-center gap-2 rounded-xl border border-[var(--gold)]/20 bg-[var(--gold)]/5 px-3 py-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--gold-soft)]" />
        <p className="text-xs text-[var(--text-muted)]">
          {BRANCHES.length === 0 ? (
            "Scan the QR code at your barbershop to see its live queue here"
          ) : (
            <>
              <span className="font-medium text-[var(--gold-soft)]">
                {shopName || BRANCHES[0].name}
              </span>{" "}
              — {BRANCHES.length} {BRANCHES.length === 1 ? "shop" : "shops"} open for
              walk-ins and bookings
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/customer/booking"
          className="flex flex-col gap-1 rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold)]/8 p-4 transition hover:bg-[var(--gold)]/12"
        >
          <CalendarClock className="h-5 w-5 text-[var(--gold-soft)]" />
          <span className="mt-1 text-sm font-semibold">Book ahead</span>
          <span className="text-xs text-[var(--text-muted)]">
            Reserve a time slot
          </span>
        </Link>
        <Link
          href="/customer/tracking"
          className="flex flex-col gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition hover:border-[var(--gold-dim)]"
        >
          <Users className="h-5 w-5 text-[var(--text-muted)]" />
          <span className="mt-1 text-sm font-semibold">My queue</span>
          <span className="text-xs text-[var(--text-muted)]">
            Track your ticket
          </span>
        </Link>
      </div>

      <section>
        <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text-faint)]">
          Nearby Shops
        </h2>
        <div className="space-y-3">
          {BRANCHES.map((branch, i) => (
            <motion.div
              key={branch.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 * i }}
            >
              <Link href={`/customer/shop/${branch.id}`}>
                <Card
                  className={cn(
                    "group p-4 transition hover:border-[var(--gold)]/40",
                    branch.status === "busy" && "border-[var(--warning)]/20",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-display text-base font-semibold">
                          {branch.name}
                        </h3>
                        <StatusBadge status={branch.status} />
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {branch.city}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-faint)] transition group-hover:text-[var(--gold-soft)]" />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[var(--bg-muted)] px-2.5 py-2 text-center">
                      <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--chip-amber-bg)] text-[var(--chip-amber-fg)]">
                        <Users className="h-3.5 w-3.5" />
                      </div>
                      <p className="mt-1.5 font-display text-lg font-bold leading-none">
                        {branch.queueCount}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--text-faint)]">
                        Queue
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-muted)] px-2.5 py-2 text-center">
                      <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--chip-coral-bg)] text-[var(--chip-coral-fg)]">
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <p className="mt-1.5 font-display text-lg font-bold leading-none">
                        {branch.avgWaitMins}
                        <span className="text-xs font-normal text-[var(--text-muted)]">
                          m
                        </span>
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--text-faint)]">
                        Avg Wait
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-muted)] px-2.5 py-2 text-center">
                      <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--chip-sky-bg)] text-[var(--chip-sky-fg)]">
                        <Armchair className="h-3.5 w-3.5" />
                      </div>
                      <p className="mt-1.5 font-display text-lg font-bold leading-none">
                        {branch.chairs}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--text-faint)]">
                        Chairs
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-[var(--text-faint)]">
                    {branch.openHours} · {branch.address}
                  </p>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
