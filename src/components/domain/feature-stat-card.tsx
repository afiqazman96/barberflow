"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// One flat bold-outline card style for every KPI tile — varying only by
// icon-tile color: "coral"/"tangerine"/"sunyellow" are all the same plain
// card now (kept as distinct prop values only so callers don't need
// changing), and "charcoal" is the one dark hero-style tile. Previously
// four different gradient tones; collapsed to this disciplined set so the
// row reads as one coherent card, not four competing colors.
const TONE_STYLES = {
  coral: "bg-[var(--bg-card)] text-[var(--text)]",
  tangerine: "bg-[var(--bg-card)] text-[var(--text)]",
  sunyellow: "bg-[var(--bg-card)] text-[var(--text)]",
  charcoal: "hero-surface bg-[var(--hero-bg)] text-[var(--hero-text)]",
} as const;

// "sunyellow" used to be the mustard/warning-colored tile, but callers pick
// a tone purely for row variety (top-earner, VIP customer, days off, cash
// variance alike) with no shared "needs attention" meaning — so it stays
// neutral like "tangerine", not mustard. A genuinely semantic warning should
// say so in its own label/value, not borrow this prop's color.
const ICON_CHIP_TONE = {
  coral: "bg-[var(--coral-soft)] text-[var(--gold-dim)]",
  tangerine: "bg-[var(--chip-mint-bg)] text-[var(--text)]",
  sunyellow: "bg-[var(--chip-mint-bg)] text-[var(--text)]",
  charcoal: "bg-white/10 text-[var(--hero-text)]",
} as const;

const MUTED_TONE = {
  coral: "text-[var(--text-muted)]",
  tangerine: "text-[var(--text-muted)]",
  sunyellow: "text-[var(--text-muted)]",
  charcoal: "text-[var(--hero-text-muted)]",
} as const;

const TREND_CHIP_TONE = {
  coral: "bg-[var(--chip-mint-bg)] text-[#2f7a56]",
  tangerine: "bg-[var(--chip-mint-bg)] text-[#2f7a56]",
  sunyellow: "bg-[var(--chip-mint-bg)] text-[#2f7a56]",
  charcoal: "bg-white/10 text-[var(--hero-text)]",
} as const;

/**
 * The four headline cards at the top of the owner dashboard — one coherent
 * bold-outline card style (varying only by icon-tile color), not four
 * different tones. Everything else (lists, charts) stays on the plain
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
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.3 }}
        className={cn(
          "relative flex flex-col gap-3 overflow-hidden rounded-[1.5rem] border-[var(--border-width)] border-[var(--border)] p-4",
          TONE_STYLES[tone],
        )}
      >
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
            <p
              className={cn(
                "max-w-full truncate font-display font-bold leading-none tracking-tight",
                // Two tiles share a phone's width: a long amount has to
                // shrink, since "RM 15,95…" is not a number anyone can use.
                value.length > 9 ? "text-base sm:text-2xl" : "text-2xl",
              )}
            >
              {value}
            </p>
            {trend && (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                  TREND_CHIP_TONE[tone],
                  trend.direction === "down" &&
                    tone !== "charcoal" &&
                    "bg-[var(--danger)]/10 text-[var(--danger)]",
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
