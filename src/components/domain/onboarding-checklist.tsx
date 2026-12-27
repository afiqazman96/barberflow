"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type OnboardingStep = {
  key: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  done: boolean;
};

/**
 * A brand-new shop's dashboard is otherwise just zero-value KPI tiles and
 * empty-state cards — nothing tells a first-time owner what to do next. This
 * sits above the fold, shows a handful of concrete setup steps with a direct
 * link each, and disappears on its own once every step is done (no
 * "dismiss" to wire up, no state to persist).
 */
export function OnboardingChecklist({ steps }: { steps: OnboardingStep[] }) {
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-surface p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold">Finish setting up your shop</p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {doneCount} of {steps.length} done
          </p>
        </div>
        <div className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-[var(--bg-muted)] sm:w-28">
          <motion.div
            className="h-full rounded-full gold-gradient"
            initial={{ width: 0 }}
            animate={{ width: `${(doneCount / steps.length) * 100}%` }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <Link
            key={step.key}
            href={step.href}
            className={cn(
              "flex items-center gap-3 rounded-2xl border p-3.5 transition",
              step.done
                ? "border-[var(--border)] bg-[var(--bg-muted)]/50"
                : "border-[var(--gold)]/25 bg-[var(--gold)]/[0.06] hover:border-[var(--gold)]/50 hover:bg-[var(--gold)]/10",
            )}
          >
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                step.done
                  ? "bg-[var(--success)]/15 text-[var(--success)]"
                  : "bg-[var(--gold)]/15 text-[var(--gold-soft)]",
              )}
            >
              {step.done ? (
                <Check className="h-4.5 w-4.5" />
              ) : (
                <step.icon className="h-4.5 w-4.5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate text-sm font-semibold",
                  step.done && "text-[var(--text-muted)] line-through",
                )}
              >
                {step.label}
              </p>
              <p className="truncate text-xs text-[var(--text-faint)]">{step.description}</p>
            </div>
            {!step.done && (
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-faint)]" />
            )}
          </Link>
        ))}
      </div>
    </motion.div>
  );
}
