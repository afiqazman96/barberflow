"use client";

import { createContext, useContext, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { SignOutButton } from "@/components/auth/sign-out-button";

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
  /** A branch/shop switcher or status pill, rendered right after the title —
   * there's no sidebar left to put it in. */
  branch?: React.ReactNode;
  /** The shop/platform mark, rendered before the title — there's no sidebar
   * brand header left to put it in. */
  logo?: React.ReactNode;
};
const TopbarExtrasContext = createContext<TopbarExtras | null>(null);

/** The signed-in user, top-right of every page — name, role, initials, with
 * sign-out tucked behind the chevron now that there's no sidebar footer to
 * hold it. */
export function UserChip({ name, role }: { name: string; role: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-full border border-[var(--sidebar-border)] bg-white/5 py-1.5 pl-1.5 pr-3 text-[var(--hero-text)] shadow-[var(--shadow-soft)] transition hover:bg-white/10"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--coral)] text-xs font-bold text-white">
          {initials(name)}
        </div>
        <div className="hidden min-w-0 leading-tight sm:block">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs capitalize text-[var(--hero-text-muted)]">{role}</p>
        </div>
        <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-[var(--hero-text-muted)] sm:block" />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow)]">
            <SignOutButton
              className="w-full justify-start text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)]"
              onNavigate={() => setOpen(false)}
            />
          </div>
        </>
      )}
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
  const extras = useContext(TopbarExtrasContext);

  return (
    <header className="safe-top sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-[var(--hero-bg)] px-4 md:h-18 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {extras?.logo}
        <h1 className="font-display hidden truncate text-lg font-semibold tracking-tight text-[var(--hero-text)] sm:block md:text-xl">
          {title}
        </h1>
        {extras?.branch}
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
  floatingNav,
  headerExtra,
  children,
}: {
  /** The bottom-center floating dock — replaces the old sidebar entirely. */
  floatingNav?: React.ReactNode;
  /** Rendered at the right of every page's `<Topbar>` — the bell and the
   * signed-in user, set once here instead of by each page. */
  headerExtra?: TopbarExtras;
  children: React.ReactNode;
}) {
  return (
    <TopbarExtrasContext.Provider value={headerExtra ?? null}>
      <div className="app-bg flex h-dvh flex-col overflow-hidden">
        <main className={cn("flex-1 overflow-y-auto", floatingNav && "pb-28")}>
          {children}
        </main>
        {floatingNav}
      </div>
    </TopbarExtrasContext.Provider>
  );
}
