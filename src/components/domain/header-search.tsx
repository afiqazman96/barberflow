"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

/**
 * The header search field — focuses on Ctrl/Cmd+K like the reference design.
 * Presentational only: there's no cross-entity search endpoint in the app
 * yet, so this doesn't filter anything on submit. Wiring it up to real
 * results is follow-up work, not part of this visual pass.
 */
export function HeaderSearch({
  placeholder = "Search customers, bookings, services...",
}: {
  placeholder?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <label className="flex w-full max-w-md items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2 text-sm text-[var(--text-faint)] shadow-[var(--shadow-soft)] transition focus-within:border-[var(--gold-dim)]/40">
      <Search className="h-4 w-4 shrink-0" />
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 bg-transparent text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none"
      />
      <kbd className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-faint)]">
        Ctrl K
      </kbd>
    </label>
  );
}
