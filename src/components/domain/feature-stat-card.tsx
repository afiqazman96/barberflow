"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE_STYLES = {
  charcoal:
    "bg-gradient-to-br from-[var(--hero-bg-elevated)] to-[var(--hero-bg)] text-[var(--hero-text)]",
  ivory: "bg-[var(--bg-card)] text-[var(--text)] border border-[var(--border)]",
  coral: "bg-gradient-to-br from-[#e35b4f] to-[var(--coral)] text-white",
  gold: "bg-gradient-to-br from-[var(--gold-soft)] to-[var(--gold)] text-white",
} as const;

const ICON_CHIP_TONE = {
  charcoal: "bg-white/10 text-[var(--hero-text)]",
  ivory: "bg-[var(--bg-muted)] text-[var(--text-muted)]",
  coral: "bg-white/20 text-white",
  gold: "bg-white/20 text-white",
} as const;

const MUTED_TONE = {
  charcoal: "text-[var(--hero-text-muted)]",
  ivory: "text-[var(--text-muted)]",
  coral: "text-white/80",
  gold: "text-white/85",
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
  delay = 0,
}: {
  icon: LucideIcon;
  tone: keyof typeof TONE_STYLES;
  value: string;
  label: string;
  trend?: { value: string; direction: "up" | "down" };
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
      className={cn(
        "flex flex-col gap-3 rounded-[1.5rem] p-4 shadow-[var(--shadow-soft)]",
        TONE_STYLES[tone],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-full", ICON_CHIP_TONE[tone])}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        {trend && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
              tone === "ivory"
                ? trend.direction === "up"
                  ? "bg-[var(--success)]/12 text-[var(--success)]"
                  : "bg-[var(--danger)]/12 text-[var(--danger)]"
                : "bg-black/15",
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
      <div>
        <p className="font-display text-2xl font-bold leading-none tracking-tight">{value}</p>
        <p className={cn("mt-1.5 truncate text-xs", MUTED_TONE[tone])}>{label}</p>
      </div>
    </motion.div>
  );
}
