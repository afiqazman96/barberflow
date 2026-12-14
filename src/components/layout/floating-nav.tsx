"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Scissors, X, Ellipsis, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type FloatingNavItem = { href: string; label: string; icon: LucideIcon };

function isActive(pathname: string, item: FloatingNavItem, firstHref: string) {
  return (
    pathname === item.href || (item.href !== firstHref && pathname.startsWith(item.href + "/"))
  );
}

/** A docked tab — icon + label stacked, the active one filled solid coral.
 * Both states always show the label; on narrow phones the label hides and
 * the pill collapses to an icon-only tap target. */
function DockButton({ item, active }: { item: FloatingNavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2.5 py-2 transition sm:px-3.5",
        active
          ? "bg-[var(--gold)] text-white shadow-[0_6px_16px_rgba(240,68,56,0.35)]"
          : "text-[var(--text)] hover:bg-[var(--bg-muted)]",
      )}
    >
      <Icon className="h-5 w-5" />
      <span
        className={cn(
          "hidden text-[10.5px] font-semibold leading-none sm:block",
          !active && "text-[var(--text-muted)]",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    setMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

/**
 * The floating pill dock at the bottom of every screen — replaces the old
 * left sidebar entirely, on desktop as well as mobile. Six labeled
 * destinations sit directly in the dock either side of the centre scissors
 * button; the button opens a radial fan of quick actions, with a trailing
 * "Lagi" item in that fan swapping to a short list of every remaining
 * module, so no existing destination is lost.
 */
export function FloatingNav({
  items,
  primary,
  quickActions,
}: {
  /** The full, role-gated set — used for active-state matching and to seed
   * the "Lagi" overflow list (everything not already reachable elsewhere). */
  items: FloatingNavItem[];
  /** Hrefs to pin either side of the centre button (split evenly left/right,
   * up to 3 a side). Defaults to the first four items. */
  primary?: string[];
  /** The radial fan's quick actions — shortcuts, not plain module nav.
   * Defaults to an empty fan (just the "Lagi" overflow item). */
  quickActions?: FloatingNavItem[];
}) {
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const firstHref = items[0]?.href ?? "";

  useEffect(() => {
    setOpen(false);
    setShowMore(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setShowMore(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const docked = useMemo(() => {
    if (primary && primary.length > 0) {
      const byHref = new Map(items.map((item) => [item.href, item]));
      const picked = primary
        .map((href) => byHref.get(href))
        .filter((x): x is FloatingNavItem => !!x);
      // Keep the dock itself visually balanced either side of the centre
      // button — an odd pick (e.g. a feature-gated item dropping out for
      // this tenant's package) bumps the odd one out to the "More" overflow
      // instead of leaving 2-vs-1 either side.
      const even = picked.length % 2 === 0 ? picked : picked.slice(0, -1);
      const mid = even.length / 2;
      return { left: even.slice(0, mid), right: even.slice(mid) };
    }
    const left = items.slice(0, 2);
    const right = items.slice(2, 4);
    return { left, right };
  }, [items, primary]);

  const actions = quickActions ?? [];

  const overflow = useMemo(() => {
    const dockedHrefs = new Set([...docked.left, ...docked.right].map((item) => item.href));
    const reserved = new Set([...dockedHrefs, ...actions.map((a) => a.href)]);
    return items.filter((item) => !reserved.has(item.href));
  }, [items, docked, actions]);

  // Fan the quick actions across a semicircle above the button; a single
  // item just goes straight up rather than sitting at an arc endpoint.
  const angleFor = (i: number, count: number) => {
    if (count <= 1) return 90;
    const start = 165;
    const end = 15;
    return start - (i * (start - end)) / (count - 1);
  };

  const baseRadius = isMobile ? 92 : 122;
  // Each item's label sits in a 64px-wide box (`w-16`); a fixed radius packs
  // them too tight once there are 5 bubbles (4 quick actions + "More"), so
  // the chord between neighbours shrinks below that box width and labels
  // overlap. Grow the radius with the bubble count to keep ~70px between
  // neighbours, never shrinking below the original look for 1-3 items.
  const totalBubbles = actions.length + (overflow.length > 0 ? 1 : 0);
  const angleStep = totalBubbles > 1 ? 150 / (totalBubbles - 1) : 0;
  const neededRadius =
    angleStep > 0 ? 70 / (2 * Math.sin((angleStep * Math.PI) / 360)) : baseRadius;
  const radius = Math.max(baseRadius, neededRadius);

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
            onClick={() => {
              setOpen(false);
              setShowMore(false);
            }}
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-auto relative flex items-center justify-center">
        {/* Radial quick-action fan */}
        <AnimatePresence>
          {open && !showMore && (
            <div className="absolute bottom-full left-1/2 h-0 w-0" role="menu">
              {actions.map((item, i) => {
                const Icon = item.icon;
                const angle = (angleFor(i, actions.length + 1) * Math.PI) / 180;
                const x = Math.cos(angle) * radius;
                const y = -Math.sin(angle) * radius;
                return (
                  <motion.div
                    key={item.href}
                    className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                    animate={{ opacity: 1, x, y, scale: 1 }}
                    exit={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                    transition={{ delay: i * 0.03, type: "spring", stiffness: 380, damping: 26 }}
                  >
                    <Link
                      href={item.href}
                      className="flex w-16 flex-col items-center gap-1.5 text-center"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--gold)] shadow-[var(--shadow)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="truncate text-[10px] font-medium leading-tight text-[var(--text)]">
                        {item.label}
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
              {overflow.length > 0 && (
                <motion.div
                  key="__more"
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    x: Math.cos((angleFor(actions.length, actions.length + 1) * Math.PI) / 180) * radius,
                    y: -Math.sin((angleFor(actions.length, actions.length + 1) * Math.PI) / 180) * radius,
                  }}
                  exit={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                  transition={{
                    delay: actions.length * 0.03,
                    type: "spring",
                    stiffness: 380,
                    damping: 26,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowMore(true)}
                    className="flex w-16 flex-col items-center gap-1.5 text-center"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--gold)] shadow-[var(--shadow)]">
                      <Ellipsis className="h-5 w-5" />
                    </span>
                    <span className="truncate text-[10px] font-medium leading-tight text-[var(--text)]">
                      More
                    </span>
                  </button>
                </motion.div>
              )}
            </div>
          )}
        </AnimatePresence>

        {/* Overflow list — every remaining module, for when the fan above
            isn't enough to keep every destination reachable. */}
        <AnimatePresence>
          {open && showMore && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              className="absolute bottom-[4.5rem] z-10 flex max-w-[92vw] flex-wrap justify-center gap-4 rounded-[2rem] border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow)]"
              role="menu"
            >
              {overflow.map((item, i) => {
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
                            ? "border-transparent bg-[var(--gold)] text-white"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--bg-muted)]",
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

        <div className="relative z-10 flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-2 shadow-[var(--shadow)] sm:gap-1.5 sm:px-3">
          {docked.left.map((item) => (
            <DockButton key={item.href} item={item} active={isActive(pathname, item, firstHref)} />
          ))}

          <button
            type="button"
            onClick={() => {
              if (open) {
                setOpen(false);
                setShowMore(false);
              } else {
                setOpen(true);
              }
            }}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open quick actions"}
            className="relative -mt-9 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dim)] text-white shadow-[0_0_0_6px_var(--champagne),0_10px_28px_rgba(240,68,56,0.55)] transition active:scale-95"
          >
            <span className="pointer-events-none absolute inset-0 -z-10 scale-150 rounded-full bg-[var(--gold)]/45 blur-xl" />
            <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_60%_at_30%_-10%,rgba(255,255,255,0.55),transparent_65%)]" />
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
