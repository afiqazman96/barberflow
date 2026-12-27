"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Scissors, Search, Users } from "lucide-react";
import { useAppStore } from "@/lib/store/app-store";

type Result = {
  key: string;
  label: string;
  sublabel: string;
  href: string;
};

/**
 * The header's global search — Ctrl/Cmd+K to focus, searches across
 * customers, this branch's bookings, and the service catalog already loaded
 * in the store. No new search endpoint: destination pages read the `q`
 * param on mount and seed their own existing in-page search/filter state
 * with it, the same pattern the dashboard's `?new=1` deep link already uses.
 */
export function HeaderSearch({
  placeholder = "Search customers, bookings, services...",
  basePath = "owner",
}: {
  placeholder?: string;
  /** Which portal's routes to deep-link into — results must stay inside
   * the signed-in role's own pages. */
  basePath?: "owner" | "cashier";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const customers = useAppStore((s) => s.customers);
  const bookings = useAppStore((s) => s.bookings);
  const services = useAppStore((s) => s.services);
  const branchId = useAppStore((s) => s.branchId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const customerResults: Result[] = customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 4)
      .map((c) => ({
        key: `customer-${c.id}`,
        label: c.name,
        sublabel: c.phone,
        href: `/${basePath}/customer?q=${encodeURIComponent(c.name)}`,
      }));

    const bookingResults: Result[] = bookings
      .filter((b) => b.branchId === branchId && b.customerName.toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({
        key: `booking-${b.id}`,
        label: b.customerName,
        sublabel: `${b.serviceNames.join(", ")} · ${b.date} ${b.time}`,
        href: `/${basePath}/appointment?q=${encodeURIComponent(b.customerName)}`,
      }));

    const serviceResults: Result[] = services
      .filter((sv) => sv.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((sv) => ({
        key: `service-${sv.id}`,
        label: sv.name,
        sublabel: sv.category,
        href: basePath === "owner" ? "/owner/settings?tab=services" : "/cashier/pos",
      }));

    return [
      { label: "Customers", icon: Users, items: customerResults },
      { label: "Bookings", icon: Calendar, items: bookingResults },
      { label: "Services", icon: Scissors, items: serviceResults },
    ].filter((g) => g.items.length > 0);
  }, [query, customers, bookings, services, branchId, basePath]);

  const hasQuery = query.trim().length > 0;

  function goTo(href: string) {
    router.push(href);
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <label className="flex w-full items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm text-[var(--text-faint)] shadow-[var(--shadow-soft)] transition focus-within:border-[var(--gold-dim)]/40">
        <Search className="h-4 w-4 shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none"
        />
        <kbd className="shrink-0 rounded-md bg-[var(--gold)]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gold-soft)]">
          Ctrl K
        </kbd>
      </label>

      {open && hasQuery && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-96 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow)]">
          {groups.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-[var(--text-muted)]">
              No results for &quot;{query}&quot;
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="mb-1 last:mb-0">
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">
                  {group.label}
                </p>
                {group.items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => goTo(item.href)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-[var(--bg-muted)]"
                  >
                    <group.icon className="h-4 w-4 shrink-0 text-[var(--gold-soft)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[var(--text)]">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-[var(--text-muted)]">
                        {item.sublabel}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
