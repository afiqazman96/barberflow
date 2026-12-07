"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  LucideIcon,
  Menu,
  X,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { SignOutButton } from "@/components/auth/sign-out-button";

type MobileNavContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
};

const MobileNavContext = createContext<MobileNavContextValue | null>(null);

export function useMobileNav() {
  return useContext(MobileNavContext);
}

/**
 * The header-right cluster (notification bell, signed-in user) — set once by
 * the portal shell, rendered by every page's `<Topbar>` without each one
 * having to pass it through `actions` itself.
 */
type TopbarExtras = {
  bell?: React.ReactNode;
  userChip?: React.ReactNode;
  /** A header-centered search field — purely presentational, every portal
   * opts in independently via `headerExtra`. */
  search?: React.ReactNode;
  /** A help/support shortcut rendered next to the bell. */
  help?: React.ReactNode;
};
const TopbarExtrasContext = createContext<TopbarExtras | null>(null);

function NavLinks({
  items,
  onNavigate,
}: {
  items: { href: string; label: string; icon: LucideIcon }[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto p-3">
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== items[0]?.href && pathname.startsWith(item.href));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] shadow-[var(--shadow-soft)]"
                : "text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
            )}
          >
            {active && (
              <span className="absolute -left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-[var(--lime)]" />
            )}
            <Icon className="h-4.5 w-4.5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarBrand({
  title,
  subtitle,
  logoUrl,
}: {
  title: string;
  subtitle?: string;
  logoUrl?: string;
}) {
  return (
    <div className="relative flex items-center gap-3 px-5 py-5">
      <div className="absolute inset-x-5 bottom-0 h-px bg-gradient-to-r from-transparent via-[var(--sidebar-border)] to-transparent" />
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={title}
          className="h-10 w-10 rounded-xl object-cover ring-1 ring-[var(--sidebar-border)]"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--sidebar-active-bg)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" alt="BarberFlow" className="h-7 w-7 object-contain" />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-bold tracking-tight text-[var(--sidebar-text)]">
          {title}
        </p>
        {subtitle && (
          <p className="text-xs text-[var(--sidebar-text-muted)]">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

function SidebarFooter({
  footerLabel,
  bell,
  onNavigate,
}: {
  footerLabel: string;
  bell?: React.ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <div className="relative p-3">
      <div className="absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-[var(--sidebar-border)] to-transparent" />
      {bell && <div className="mb-2">{bell}</div>}
      <SignOutButton
        label={footerLabel}
        onNavigate={onNavigate}
        className="w-full justify-start text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]"
      />
    </div>
  );
}

export function Sidebar({
  title,
  subtitle,
  logoUrl,
  items,
  footerLabel = "Sign out",
  beforeNav,
  bell,
}: {
  title: string;
  subtitle?: string;
  logoUrl?: string;
  items: { href: string; label: string; icon: LucideIcon }[];
  footerLabel?: string;
  /** Rendered between the brand header and the nav links — e.g. a branch switcher. */
  beforeNav?: React.ReactNode;
  /** Rendered above sign-out in the footer — e.g. `<NotificationBell />`. */
  bell?: React.ReactNode;
}) {
  const mobileNav = useMobileNav();
  const setOpen = mobileNav?.setOpen;
  const open = mobileNav?.open ?? false;
  const pathname = usePathname();
  // The blurred glass look is only switched on once the slide-in settles —
  // some mobile GPUs show a compositing seam when `backdrop-filter` is
  // active on an element mid-transform, so it's never on during the slide.
  const [settled, setSettled] = useState(false);
  const close = useCallback(() => {
    setOpen?.(false);
    setSettled(false);
  }, [setOpen]);

  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <aside className="sidebar-glass relative hidden h-dvh w-64 shrink-0 flex-col overflow-hidden border-r border-[var(--sidebar-border)] bg-gradient-to-b from-[var(--sidebar-bg-elevated)] via-[var(--sidebar-bg)] to-[rgba(18,10,28,0.88)] lg:flex">
        <div className="pointer-events-none absolute -left-16 top-1/3 h-56 w-56 rounded-full bg-[var(--lavender)]/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-[var(--gold)]/20 blur-3xl" />
        <div className="relative z-10 flex h-full flex-col">
          <SidebarBrand title={title} subtitle={subtitle} logoUrl={logoUrl} />
          {beforeNav}
          <NavLinks items={items} />
          <SidebarFooter footerLabel={footerLabel} bell={bell} />
        </div>
      </aside>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
            <motion.button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
            />
            <motion.aside
              className={cn(
                "safe-top absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col overflow-hidden border-r border-[var(--sidebar-border)] bg-gradient-to-b from-[var(--sidebar-bg-elevated)] via-[var(--sidebar-bg)] to-[rgba(18,10,28,0.88)] shadow-[var(--shadow)]",
                settled && "sidebar-glass",
              )}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              onAnimationComplete={() => setSettled(true)}
            >
              <div className="pointer-events-none absolute -left-16 top-1/3 h-56 w-56 rounded-full bg-[var(--lavender)]/15 blur-3xl" />
              <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-[var(--gold)]/20 blur-3xl" />
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative pr-12">
                  <SidebarBrand title={title} subtitle={subtitle} logoUrl={logoUrl} />
                  <button
                    type="button"
                    onClick={close}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2 text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]"
                    aria-label="Close navigation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {beforeNav}
                <NavLinks items={items} onNavigate={close} />
                <SidebarFooter footerLabel={footerLabel} bell={bell} onNavigate={close} />
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

/** The signed-in user, top-right of every page — name, role, initials. */
export function UserChip({ name, role }: { name: string; role: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] py-1.5 pl-1.5 pr-3 shadow-[var(--shadow-soft)]">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-xs font-bold text-[var(--on-gold)]">
        {initials(name)}
      </div>
      <div className="hidden min-w-0 leading-tight sm:block">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="truncate text-xs capitalize text-[var(--text-faint)]">{role}</p>
      </div>
      <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-[var(--text-faint)] sm:block" />
    </div>
  );
}

export function Topbar({
  title,
  actions,
}: {
  title: string;
  actions?: React.ReactNode;
}) {
  const mobileNav = useMobileNav();
  const extras = useContext(TopbarExtrasContext);

  return (
    <header className="safe-top sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg)]/85 px-4 backdrop-blur-xl md:h-16 md:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        {mobileNav && (
          <button
            type="button"
            onClick={() => mobileNav.setOpen(true)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text)] shadow-[var(--shadow-soft)] transition hover:border-[var(--gold-dim)] hover:text-[var(--gold-soft)] lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <h1 className="font-display truncate text-lg font-semibold tracking-tight md:text-xl">
          {title}
        </h1>
      </div>
      {extras?.search && (
        <div className="hidden min-w-0 flex-1 justify-center md:flex">
          {extras.search}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-2.5">
        {actions}
        {extras?.help}
        {extras?.bell}
        {extras?.userChip}
      </div>
    </header>
  );
}

export function AppShell({
  sidebar,
  bottomNav,
  headerExtra,
  children,
}: {
  sidebar: React.ReactNode;
  bottomNav?: React.ReactNode;
  /** Rendered at the right of every page's `<Topbar>` — the bell and the
   * signed-in user, set once here instead of by each page. */
  headerExtra?: TopbarExtras;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const value = useMemo(
    () => ({ open, setOpen, toggle }),
    [open, toggle],
  );

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <MobileNavContext.Provider value={value}>
      <TopbarExtrasContext.Provider value={headerExtra ?? null}>
        <div className="app-bg flex h-dvh overflow-hidden">
          {sidebar}
          <div className="flex min-w-0 flex-1 flex-col">
            <main
              className={cn("flex-1 overflow-y-auto", bottomNav && "pb-28 lg:pb-6")}
            >
              {children}
            </main>
            {bottomNav}
          </div>
        </div>
      </TopbarExtrasContext.Provider>
    </MobileNavContext.Provider>
  );
}
