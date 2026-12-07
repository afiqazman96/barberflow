"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  ShoppingCart,
  UserPlus,
  MoreHorizontal,
  Users,
  BarChart3,
  Package,
  UserCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type QuickAction = {
  href: string;
  label: string;
  icon: typeof CalendarPlus;
  variant: "lime" | "pink" | "violet";
};

const ACTIONS: QuickAction[] = [
  { href: "/owner/appointment?new=1", label: "New Booking", icon: CalendarPlus, variant: "lime" },
  { href: "/owner/queue?register=1", label: "Walk-in Queue", icon: UserPlus, variant: "pink" },
  { href: "/owner/pos", label: "POS Sales", icon: ShoppingCart, variant: "violet" },
];

const VARIANT_STYLES: Record<QuickAction["variant"], string> = {
  lime: "border-transparent bg-[var(--lime)] text-[var(--lime-text)] shadow-[0_6px_20px_rgba(212,245,66,0.35)] hover:brightness-95",
  pink: "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] shadow-[var(--shadow-soft)] hover:border-[var(--gold-soft)]/50",
  violet: "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] shadow-[var(--shadow-soft)] hover:border-[var(--lavender)]/50",
};

const ICON_CHIP_STYLES: Record<QuickAction["variant"], string> = {
  lime: "bg-black/10 text-[var(--lime-text)]",
  pink: "bg-[var(--chip-sky-bg)] text-[var(--chip-sky-fg)]",
  violet: "bg-[var(--chip-violet-bg)] text-[var(--chip-violet-fg)]",
};

/** Other existing screens an owner reaches for less often than the three
 * primary shortcuts above — plain links, nothing new behind them. */
const MORE_LINKS = [
  { href: "/owner/customer", label: "Customers", icon: UserCircle },
  { href: "/owner/staff", label: "Staff", icon: Users },
  { href: "/owner/inventory", label: "Inventory", icon: Package },
  { href: "/owner/reports", label: "Reports", icon: BarChart3 },
];

/**
 * The shortcuts to the workflows an owner reaches for most — each a plain
 * link into the existing page (`?new=1` / `?register=1` just pop that page's
 * own "create" modal open), nothing new behind them. "More" opens a small
 * menu of other existing screens rather than linking anywhere on its own.
 */
export function QuickActions({ className }: { className?: string }) {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className={cn("grid grid-cols-2 gap-3", className)}>
      {ACTIONS.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.href}
            href={action.href}
            className={cn(
              "flex flex-col items-start justify-center gap-2.5 rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 active:scale-[0.97]",
              VARIANT_STYLES[action.variant],
            )}
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full",
                ICON_CHIP_STYLES[action.variant],
              )}
            >
              <Icon className="h-4.5 w-4.5" />
            </span>
            <span className="text-xs font-semibold leading-tight sm:text-sm">
              {action.label}
            </span>
          </Link>
        );
      })}

      <div className="relative">
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          className="flex w-full flex-col items-start justify-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3.5 text-left text-[var(--text)] shadow-[var(--shadow-soft)] transition-all duration-200 hover:border-[var(--gold-dim)]/40 active:scale-[0.97]"
          aria-expanded={moreOpen}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
            <MoreHorizontal className="h-4.5 w-4.5" />
          </span>
          <span className="text-xs font-semibold leading-tight sm:text-sm">More</span>
        </button>

        {moreOpen && (
          <>
            <button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setMoreOpen(false)}
            />
            <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow)]">
              {MORE_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <Icon className="h-4 w-4 text-[var(--text-faint)]" />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
