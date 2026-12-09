"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE_STYLES = {
  charcoal:
    "border border-white/8 bg-gradient-to-br from-[var(--hero-bg-elevated)] to-[var(--hero-bg)] text-[var(--hero-text)]",
  ivory: "bg-[var(--bg-card)] text-[var(--text)] border border-[var(--border)]",
  coral: "border border-white/10 bg-gradient-to-br from-[#e35b4f] to-[var(--coral)] text-white",
  silver:
    "border border-black/5 bg-gradient-to-br from-white to-[#e7e2d8] text-[var(--text)]",
} as const;

const ICON_CHIP_TONE = {
  charcoal: "bg-white/10 text-[var(--hero-text)]",
  ivory: "bg-[var(--bg-muted)] text-[var(--text-muted)]",
  coral: "bg-white/20 text-white",
  silver: "bg-black/5 text-[var(--text)]",
} as const;

const MUTED_TONE = {
  charcoal: "text-[var(--hero-text-muted)]",
  ivory: "text-[var(--text-muted)]",
  coral: "text-white/80",
  silver: "text-[var(--text-muted)]",
} as const;

const TREND_CHIP_TONE = {
  charcoal: "bg-[var(--gold-soft)] text-[#3d2f10]",
  ivory: null, // uses success/danger semantic colors instead
  coral: "bg-white/90 text-[var(--coral)]",
  silver: "bg-[var(--gold-soft)] text-[#3d2f10]",
} as const;

// A soft ambient glow behind each card, tinted to its own tone — the layered,
// lit-from-within depth the flat first pass was missing.
const GLOW_TONE = {
  charcoal: "bg-[var(--gold)]/25",
  ivory: "bg-white/20",
  coral: "bg-[var(--coral)]/35",
  silver: "bg-[var(--gold-soft)]/25",
} as const;

/**
 * The four headline cards at the top of the owner dashboard — each in a
 * different tone so the row reads as a set of distinct instruments, not
 * four repeats of the same card. Everything else (lists, charts, the fifth
 * "avg wait" tile) stays on the plain white `card-surface` treatment.
 */
export function FeatureStatCard({
  icon: Icon,
  tone,
  value,
  label,
  trend,
  /** Decorative flourish anchored bottom-right, behind the content — e.g. a
   * barber-pole icon on the "most popular service" card. Purely visual. */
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
        {artwork && (
          <div className="pointer-events-none absolute -bottom-3 -right-3 opacity-90">{artwork}</div>
        )}
        <div className="relative flex items-start justify-between gap-2">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-full", ICON_CHIP_TONE[tone])}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
              TREND_CHIP_TONE[tone] ??
                (trend.direction === "up"
                  ? "bg-[var(--success)]/12 text-[var(--success)]"
                  : "bg-[var(--danger)]/12 text-[var(--danger)]"),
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
        <div className={cn("relative min-w-0", artwork && "pr-9")}>
          <p className="truncate font-display text-2xl font-bold leading-none tracking-tight">
            {value}
          </p>
          <p className={cn("mt-1.5 truncate text-xs", MUTED_TONE[tone])}>{label}</p>
        </div>
      </motion.div>
    </div>
  );
}
