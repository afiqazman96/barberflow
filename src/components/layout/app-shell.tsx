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
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import {
  ChevronDown,
  LucideIcon,
  Menu,
  Settings,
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
  brand?: React.ReactNode;
  branch?: React.ReactNode;
  /** The switcher again below `lg`, on its own row: the header has no room. */
  branchBar?: React.ReactNode;
  /** The global search field — sits in the header's middle gap, so it only
   * renders where there's room (`lg:` and up); it's still reachable below
   * that width via each module's own in-page search. */
  search?: React.ReactNode;
  bell?: React.ReactNode;
  userChip?: React.ReactNode;
};

/**
 * The BarberFlow brand mark, top-left of the header — used to live in the
 * sidebar's own brand block; now the sidebar is gone (floating dock nav
 * instead), every page's header carries it instead.
 */
export function BrandMark({
  title,
  subtitle,
  logoUrl,
}: {
  title: string;
  subtitle?: string;
  logoUrl?: string;
}) {
  return (
    <div className="flex min-w-0 shrink-0 items-center gap-2.5">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={title} className="h-9 w-9 rounded-xl object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo-mark.png" alt="BarberFlow" className="h-9 w-9 shrink-0 object-contain" />
      )}
      <div className="hidden min-w-0 leading-tight md:block">
        <p className="truncate font-display text-sm font-bold tracking-tight text-[var(--text)]">
          {title}
        </p>
        {subtitle && <p className="truncate text-[11px] text-[var(--text-muted)]">{subtitle}</p>}
      </div>
    </div>
  );
}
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
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active
                ? "bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] shadow-[var(--shadow-soft)]"
                : "text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover-bg)] hover:text-[var(--sidebar-text)]",
            )}
          >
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
    <div className="flex items-center gap-3 border-b border-[var(--sidebar-border)] px-5 py-5">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={title}
          className="h-10 w-10 rounded-xl object-cover ring-1 ring-[var(--sidebar-border)]"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/logo-mark.png" alt="BarberFlow" className="h-10 w-10 shrink-0 object-contain" />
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
        <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-[var(--coral)]/10 blur-3xl" />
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
              <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-[var(--coral)]/10 blur-3xl" />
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

/** The signed-in user, top-right of every page — initials avatar and a
 * chevron; name/role stay a tooltip rather than visible text, matching the
 * reference's compact header treatment. Opens an account menu (settings link,
 * sign out) — the chevron implies a menu, so it needs to actually be one. */
export function UserChip({
  name,
  role,
  settingsHref,
}: {
  name: string;
  role: string;
  /** Portals without a settings/profile page (cashier, super-admin) omit this. */
  settingsHref?: string;
}) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow-soft)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--gold)]/30"
          title={`${name} · ${role}`}
          aria-label={`Account menu for ${name}`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] text-xs font-bold text-[var(--on-gold)]">
            {initials(name)}
          </div>
          <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-[var(--text-faint)] sm:block" />
        </button>
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-[14rem] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow)]"
        >
          <div className="truncate px-3 py-2 text-sm">
            <div className="truncate font-medium text-[var(--text)]">{name}</div>
            <div className="truncate text-xs text-[var(--text-faint)]">{role}</div>
          </div>
          <DropdownMenuPrimitive.Separator className="my-1 h-px bg-[var(--border)]" />
          {settingsHref && (
            <DropdownMenuPrimitive.Item asChild>
              <Link
                href={settingsHref}
                className="flex cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text)] outline-none transition data-[highlighted]:bg-[var(--gold)]/12 data-[highlighted]:text-[var(--gold-dim)]"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
            </DropdownMenuPrimitive.Item>
          )}
          <DropdownMenuPrimitive.Item asChild>
            <SignOutButton className="w-full justify-start gap-2 rounded-lg px-3 py-2 text-sm font-normal text-[var(--text)] hover:bg-[var(--gold)]/12 hover:text-[var(--gold-dim)]" />
          </DropdownMenuPrimitive.Item>
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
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
    <>
      <header className="topbar sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg)] px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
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
          {extras?.brand}
          <h1 className="font-display truncate text-lg font-semibold tracking-tight md:text-xl">
            {title}
          </h1>
        </div>
        {extras?.search && (
          <div className="hidden min-w-0 flex-1 justify-center px-4 lg:flex">{extras.search}</div>
        )}
        <div className="flex shrink-0 items-center gap-2.5">
          {extras?.branch}
          {actions}
          {extras?.bell}
          {extras?.userChip}
        </div>
      </header>
      {extras?.branchBar}
    </>
  );
}

export function AppShell({
  sidebar,
  bottomNav,
  headerExtra,
  children,
}: {
  /** A desktop-flex sidebar (the old left nav). Pass `null` when `bottomNav`
   * is a `<FloatingNav>` — it's `fixed`-positioned and needs no flex space. */
  sidebar?: React.ReactNode;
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

  // A wrong-portal visit gets silently bounced back here by `requirePortal`
  // (session.ts) — without this, a stale bookmark or typo'd URL just lands
  // back on the user's own dashboard with no explanation at all.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("denied") !== "1") return;
    params.delete("denied");
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
    // Deferred a tick: on a fresh full-page load (this fires right after the
    // redirect's hydration), <Toaster>'s own mount effect hasn't subscribed
    // yet — firing synchronously here drops the toast before anyone's
    // listening for it.
    const timer = setTimeout(() => {
      toast.info("You don't have access to that page", {
        description: "You've been brought back to your own dashboard.",
      });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // No sidebar (the floating dock replaces it) means nothing left to toggle —
  // Topbar's mobile hamburger button only renders when this is non-null.
  return (
    <MobileNavContext.Provider value={sidebar ? value : null}>
      <TopbarExtrasContext.Provider value={headerExtra ?? null}>
        <div className="app-bg flex h-dvh overflow-hidden">
          {sidebar}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* The floating dock sits fixed over every breakpoint now (not
                just mobile), so it always needs the content clearance below —
                no desktop-only `lg:pb-6` reset. */}
            <main className={cn("flex-1 overflow-y-auto", bottomNav && "pb-36")}>
              {children}
            </main>
            {bottomNav}
          </div>
        </div>
      </TopbarExtrasContext.Provider>
    </MobileNavContext.Provider>
  );
}
