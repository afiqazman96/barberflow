"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface PillTab {
  value: string;
  label: string;
  /** Rendered as a dimmed suffix, e.g. a count. */
  count?: number;
}

/**
 * Horizontal-scrolling segmented control: one solid pill for the selected
 * tab, plain text pills for the rest. Used for status filters (queue),
 * category pickers (POS) and workflow switches (POS Sell/Receipts/Drawer) —
 * anywhere a person picks exactly one of a short list.
 */
export function PillTabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: PillTab[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  // The edge fade is only a "there's more, scroll to see it" hint — applying
  // it unconditionally fades/clips the first and last pill even when every
  // tab already fits, which reads as a rendering glitch, not a hint.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const check = () => setOverflowing(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tabs.length]);

  return (
    <div
      ref={scrollerRef}
      className={cn(
        "flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        overflowing &&
          "[mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-24px),transparent)]",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            aria-pressed={active}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition",
              active
                ? "bg-[var(--gold)] text-white shadow-[var(--shadow-soft)]"
                : "bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text)]",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn("ml-1", active ? "opacity-70" : "opacity-60")}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
