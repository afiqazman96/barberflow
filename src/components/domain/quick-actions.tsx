"use client";

import Link from "next/link";
import { CalendarPlus, ShoppingCart, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

type QuickAction = {
  href: string;
  label: string;
  icon: typeof CalendarPlus;
  highlight?: boolean;
};

const ACTIONS: QuickAction[] = [
  { href: "/owner/appointment?new=1", label: "New Booking", icon: CalendarPlus, highlight: true },
  { href: "/owner/queue?register=1", label: "Walk-in Queue", icon: UserPlus },
  { href: "/owner/pos", label: "POS Sales", icon: ShoppingCart },
];

/**
 * The three shortcuts to the workflows an owner reaches for most — each a
 * plain link into the existing page (`?new=1` / `?register=1` just pop that
 * page's own "create" modal open), nothing new behind them.
 */
export function QuickActions({ className }: { className?: string }) {
  return (
    <div className={cn("grid grid-cols-3 gap-2.5 sm:gap-3", className)}>
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.href}
            href={action.href}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-3 py-3 text-center transition-all duration-200 active:scale-[0.97] sm:flex-row sm:gap-2 sm:px-4",
              action.highlight
                ? "border-transparent bg-[var(--lime)] text-[var(--lime-text)] shadow-[0_6px_20px_rgba(215,255,77,0.35)] hover:brightness-95"
                : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] shadow-[var(--shadow-soft)] hover:border-[var(--gold-dim)]/40 hover:bg-[var(--bg-muted)]",
            )}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold leading-tight sm:text-sm">
              {action.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
