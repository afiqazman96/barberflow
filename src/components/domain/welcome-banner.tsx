"use client";

import { motion } from "framer-motion";
import { Armchair, Scissors } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The dark "welcome" surface at the top of the owner dashboard — a greeting
 * over flowing wave bands and a line-art barber chair, the one visual
 * flourish per screen. Purely decorative (CSS/SVG, no imagery to source).
 */
export function WelcomeBanner({
  greeting,
  name,
  subtitle,
  dateLabel,
  className,
}: {
  greeting: string;
  name: string;
  subtitle: string;
  /** e.g. "Wed, 9 Dec" — shown as a small pill, top-right. */
  dateLabel?: string;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "relative flex min-h-[9.5rem] flex-1 items-center overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--hero-bg-elevated)] via-[var(--hero-bg)] to-[#200a33] px-6 py-6 text-[var(--hero-text)] shadow-[var(--shadow)] sm:px-8",
        className,
      )}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d="M0,140 C150,180 300,80 450,120 C600,160 700,100 800,130 L800,220 L0,220 Z"
          fill="var(--gold)"
          opacity="0.2"
        />
        <path
          d="M0,165 C180,125 320,205 480,155 C620,115 720,175 800,155 L800,220 L0,220 Z"
          fill="var(--gold-soft)"
          opacity="0.16"
        />
        <path
          d="M0,185 C200,155 380,215 560,175 C650,155 740,195 800,180 L800,220 L0,220 Z"
          fill="var(--lime)"
          opacity="0.12"
        />
      </svg>
      <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[var(--gold-soft)]/25 blur-3xl" />

      {dateLabel && (
        <span className="absolute right-4 top-4 z-10 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-[var(--hero-text)] sm:right-6 sm:top-6">
          {dateLabel}
        </span>
      )}

      <div className="relative z-10 min-w-0 flex-1">
        <p className="font-display text-xl font-bold tracking-tight sm:text-2xl">
          {greeting}, {name} <span aria-hidden>👋</span>
        </p>
        <p className="mt-1.5 max-w-xs text-sm text-[var(--hero-text-muted)]">{subtitle}</p>
      </div>

      <div className="pointer-events-none absolute -bottom-4 right-3 sm:right-8">
        <div className="absolute inset-0 rounded-full bg-[var(--lime)]/20 blur-2xl" />
        <Armchair
          className="relative h-24 w-24 text-[var(--hero-text)] opacity-80 sm:h-28 sm:w-28"
          strokeWidth={1.25}
        />
        <Scissors
          className="absolute -right-1 -top-1 h-6 w-6 -rotate-12 text-[var(--lime)] opacity-90"
          strokeWidth={1.5}
        />
      </div>
    </motion.div>
  );
}
