"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Scissors, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type FloatingNavItem = { href: string; label: string; icon: LucideIcon };

function isActive(pathname: string, item: FloatingNavItem, firstHref: string) {
  return (
    pathname === item.href || (item.href !== firstHref && pathname.startsWith(item.href + "/"))
  );
}

function DockButton({
  item,
  active,
}: {
  item: FloatingNavItem;
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-label={item.label} className="flex flex-col items-center gap-1">
      <span
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-full border transition",
          active
            ? "border-transparent bg-[var(--coral)] text-white shadow-[0_6px_18px_rgba(217,69,58,0.35)]"
            : "border-transparent text-[var(--text-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--text)]",
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span
        className={cn(
          "text-[10px] font-semibold leading-tight text-[var(--coral)]",
          !active && "invisible",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}

/**
 * The floating glass dock at the bottom of every screen — replaces the old
 * left sidebar entirely, on desktop as well as mobile. A handful of
 * frequent destinations sit directly in the dock either side of the centre
 * scissors button; everything else (and a duplicate of those same four, for
 * discoverability) lives behind it in the fan-out panel.
 */
export function FloatingNav({
  items,
  primary,
}: {
  items: FloatingNavItem[];
  /** Hrefs to pin either side of the centre button, in order (split evenly
   * left/right, up to 3 a side). Defaults to the first four items. */
  primary?: string[];
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const firstHref = items[0]?.href ?? "";

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const docked = useMemo(() => {
    if (primary && primary.length > 0) {
      const byHref = new Map(items.map((item) => [item.href, item]));
      const picked = primary.map((href) => byHref.get(href)).filter((x): x is FloatingNavItem => !!x);
      const mid = Math.ceil(picked.length / 2);
      return { left: picked.slice(0, mid), right: picked.slice(mid) };
    }
    const left = items.slice(0, 2);
    const right = items.slice(2, 4);
    return { left, right };
  }, [items, primary]);

  const fanned = items.length <= 6;

  return (
    <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-3">
      <AnimatePresence>
        {open && (
          <motion.button
            type="button"
            aria-label="Close menu"
            className="pointer-events-auto fixed inset-0 z-0 bg-[var(--hero-bg)]/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-auto relative flex items-center justify-center">
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              className={cn(
                "glass-dock absolute bottom-[4.5rem] z-10 rounded-[2rem] border border-[var(--sidebar-border)] bg-gradient-to-b from-[var(--sidebar-bg-elevated)] to-[var(--sidebar-bg)] p-4 shadow-[var(--shadow)]",
                fanned ? "flex max-w-[92vw] flex-wrap justify-center gap-4" : "grid max-w-[92vw] grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-5",
              )}
              role="menu"
            >
              {items.map((item, i) => {
                const Icon = item.icon;
                const active = isActive(pathname, item, firstHref);
                return (
                  <motion.div
                    key={item.href}
                    initial={{ opacity: 0, scale: 0.5, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.5, y: 8 }}
                    transition={{ delay: i * 0.02, type: "spring", stiffness: 380, damping: 26 }}
                  >
                    <Link
                      href={item.href}
                      className="flex w-14 flex-col items-center gap-1.5 text-center"
                    >
                      <span
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-full border transition",
                          active
                            ? "border-transparent bg-[var(--coral)] text-white"
                            : "border-[var(--sidebar-border)] bg-black/[0.02] text-[var(--text)] hover:bg-[var(--sidebar-hover-bg)]",
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="truncate text-[10px] font-medium leading-tight text-[var(--text-muted)]">
                        {item.label}
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="glass-dock relative z-10 flex items-center gap-2 rounded-full border border-[var(--sidebar-border)] bg-gradient-to-b from-[var(--sidebar-bg-elevated)] to-[var(--sidebar-bg)] px-3 py-3 shadow-[var(--shadow)]">
          {docked.left.map((item) => (
            <DockButton key={item.href} item={item} active={isActive(pathname, item, firstHref)} />
          ))}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="relative -my-4 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--coral)] to-[#a52e26] text-white shadow-[0_10px_28px_rgba(217,69,58,0.5)] transition active:scale-95"
          >
            <motion.span
              animate={{ rotate: open ? 135 : 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              {open ? <X className="h-6 w-6" /> : <Scissors className="h-6 w-6" />}
            </motion.span>
          </button>

          {docked.right.map((item) => (
            <DockButton key={item.href} item={item} active={isActive(pathname, item, firstHref)} />
          ))}
        </div>
      </div>
    </div>
  );
}
