"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Four solid, opaque tones — one per KPI card, matching the reference's
// "each card is its own color" headline row rather than four repeats of one
// card style.
const TONE_STYLES = {
  coral: "bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dim)] text-white",
  tangerine: "bg-gradient-to-br from-[var(--tangerine)] to-[#e6790a] text-white",
  // Dark text on this one — white at any opacity fails contrast against the
  // bright sun-yellow fill (WCAG flags white-on-#FFBB00 even at full
  // strength), unlike the other three tones which are dark enough for white
  // to read cleanly.
  sunyellow: "bg-gradient-to-br from-[var(--sun-yellow)] to-[var(--tangerine)] text-[#5c3d00]",
  charcoal:
    "border border-white/8 bg-gradient-to-br from-[var(--hero-bg-elevated)] to-[var(--hero-bg)] text-[var(--hero-text)]",
} as const;

const ICON_CHIP_TONE = {
  coral: "bg-white/20 text-white",
  tangerine: "bg-white/20 text-white",
  sunyellow: "bg-white/35 text-[#5c3d00]",
  charcoal: "bg-white/10 text-[var(--hero-text)]",
} as const;

const MUTED_TONE = {
  coral: "text-white/80",
  tangerine: "text-white/80",
  sunyellow: "text-[#5c3d00]/75",
  charcoal: "text-[var(--hero-text-muted)]",
} as const;

const TREND_CHIP_TONE = {
  coral: "bg-white/90 text-[var(--gold-dim)]",
  tangerine: "bg-white/90 text-[#b35f00]",
  sunyellow: "bg-[#5c3d00]/90 text-white",
  charcoal: "bg-[var(--gold-soft)] text-white",
} as const;

// A soft ambient glow behind each card, tinted to its own tone — the
// layered, lit-from-within depth a flat card is missing.
const GLOW_TONE = {
  coral: "bg-[var(--gold)]/45",
  tangerine: "bg-[var(--tangerine)]/45",
  sunyellow: "bg-[var(--sun-yellow)]/45",
  charcoal: "bg-[var(--gold)]/30",
} as const;

/**
 * The four headline cards at the top of the owner dashboard — each a solid,
 * distinct color so the row reads as a set of instruments, not four repeats
 * of the same card. Everything else (lists, charts) stays on the plain
 * white `card-surface` treatment.
 */
export function FeatureStatCard({
  icon: Icon,
  tone,
  value,
  label,
  trend,
  /** Decorative flourish anchored bottom-right, behind the content —
   * defaults to a large, faint ghost of the card's own icon; pass a custom
   * node (e.g. a barber-pole SVG) to override it. Purely visual. */
  artwork,
  delay = 0,
}: {
  icon: LucideIcon;
  tone: keyof typeof TONE_STYLES;
  value: string;
  label: string;
  trend?: { value: string; direction: "up" | "down" };
  artwork?: React.ReactNode;
  delay?: number;
}) {
  return (
    <div className="relative">
      <div
        className={cn(
          "pointer-events-none absolute -inset-3 -z-10 rounded-[2rem] blur-2xl",
          GLOW_TONE[tone],
        )}
      />
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.3 }}
        className={cn(
          "relative flex flex-col gap-3 overflow-hidden rounded-[1.5rem] p-4 shadow-[var(--shadow)]",
          TONE_STYLES[tone],
        )}
      >
        {/* A glossy sheen — a soft diagonal light catching the upper-left,
            plus a hairline top highlight — so the solid fill reads as
            lacquered and lit, not flat paint. */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_120%_70%_at_12%_-10%,rgba(255,255,255,0.4),transparent_60%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
          aria-hidden
        />
        {tone === "charcoal" && (
          <svg
            className="pointer-events-none absolute inset-x-0 bottom-0 h-full w-full"
            viewBox="0 0 300 150"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path
              d="M0,110 C70,135 140,75 210,100 C250,114 280,95 300,100 L300,150 L0,150 Z"
              fill="var(--gold)"
              opacity="0.22"
            />
            <path
              d="M0,125 C90,95 160,145 300,118 L300,150 L0,150 Z"
              fill="var(--gold-soft)"
              opacity="0.16"
            />
          </svg>
        )}
        <div className="pointer-events-none absolute -bottom-4 -right-4 opacity-[0.16]" aria-hidden>
          {artwork ?? <Icon className="h-24 w-24 rotate-[-12deg]" strokeWidth={1.5} />}
        </div>
        <div className="relative flex items-start justify-between gap-2">
          <div className={cn("flex h-10 w-10 items-center justify-center rounded-full", ICON_CHIP_TONE[tone])}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        </div>
        <div className="relative min-w-0">
          <p className={cn("truncate text-xs", MUTED_TONE[tone])}>{label}</p>
          {/* Wrap rather than share the row — at the ~4-up tile width the
              trend chip otherwise squeezes the value into an ellipsis even
              for a short figure like "RM 0.00". */}
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="max-w-full truncate font-display text-2xl font-bold leading-none tracking-tight">
              {value}
            </p>
            {trend && (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                  TREND_CHIP_TONE[tone],
                )}
              >
                {trend.direction === "up" ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {trend.value}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
