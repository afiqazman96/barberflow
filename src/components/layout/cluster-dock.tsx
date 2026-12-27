"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type NavClusterItem = { href: string; label: string; icon: LucideIcon };

export type NavCluster = {
  key: string;
  label: string;
  icon: LucideIcon;
  items: NavClusterItem[];
};

function isActive(pathname: string, href: string, firstHref: string) {
  return pathname === href || (href !== firstHref && pathname.startsWith(href + "/"));
}

/**
 * The floating cluster dock — replaces the old six-slot dock + radial
 * scissors fan. Every cluster sits directly in the bar; a cluster with one
 * item is just a nav link, a cluster with several pops a small shelf of its
 * items up from that bubble. No left sidebar, no overflow hidden behind a
 * centre button — every destination is at most one tap away.
 */
export function ClusterDock({ clusters }: { clusters: NavCluster[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const pathname = usePathname();
  const firstHref = clusters[0]?.items[0]?.href ?? "";

  useEffect(() => {
    setOpenKey(null);
  }, [pathname]);

  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKey(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openKey]);

  const openCluster = clusters.find((c) => c.key === openKey);

  return (
    <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-3">
      <AnimatePresence>
        {openCluster && (
          <motion.button
            type="button"
            aria-label="Close menu"
            className="pointer-events-auto fixed inset-0 z-0 bg-[var(--hero-bg)]/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenKey(null)}
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-auto relative flex items-center justify-center">
        <AnimatePresence>
          {openCluster && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="absolute bottom-[4.75rem] z-10 flex min-w-[11rem] flex-col gap-1 rounded-[1.25rem] border-[length:var(--border-width)] border-[var(--border)] bg-[var(--bg-elevated)] p-2"
              role="menu"
            >
              {openCluster.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href, firstHref);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition",
                      active
                        ? "bg-[var(--gold)] text-[var(--on-gold)]"
                        : "text-[var(--text)] hover:bg-[var(--bg-muted)]",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-10 flex items-center gap-1 rounded-full border-[length:var(--border-width)] border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-2 sm:gap-1.5 sm:px-3">
          {clusters.map((cluster) => {
            const Icon = cluster.icon;
            const isSingle = cluster.items.length <= 1;
            const clusterActive = cluster.items.some((item) =>
              isActive(pathname, item.href, firstHref),
            );
            const isOpen = openKey === cluster.key;

            const buttonClass = cn(
              "flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2.5 py-2 transition sm:px-3.5",
              clusterActive || isOpen
                ? "bg-[var(--gold)] text-[var(--on-gold)]"
                : "text-[var(--text)] hover:bg-[var(--bg-muted)]",
            );
            const labelClass = cn(
              "hidden text-[10.5px] font-semibold leading-none sm:block",
              !(clusterActive || isOpen) && "text-[var(--text-muted)]",
            );

            if (isSingle) {
              const href = cluster.items[0]?.href ?? "#";
              return (
                <Link
                  key={cluster.key}
                  href={href}
                  aria-label={cluster.label}
                  aria-current={clusterActive ? "page" : undefined}
                  className={buttonClass}
                >
                  <Icon className="h-5 w-5" />
                  <span className={labelClass}>{cluster.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={cluster.key}
                type="button"
                aria-label={cluster.label}
                aria-expanded={isOpen}
                aria-current={clusterActive ? "page" : undefined}
                onClick={() => setOpenKey(isOpen ? null : cluster.key)}
                className={buttonClass}
              >
                <Icon className="h-5 w-5" />
                <span className={labelClass}>{cluster.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
