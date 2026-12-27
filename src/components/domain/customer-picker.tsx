"use client";

import { useId, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Customer } from "@/lib/types";
import { cn, phoneKeyOf } from "@/lib/utils";

const SHOWN = 8;

/** Finds a customer by name or phone for the bill, however many there are. */
export function CustomerPicker({
  customers,
  value,
  onChange,
}: {
  customers: Customer[];
  /** The picked customer, or null for a walk-in. */
  value: string | null;
  onChange: (id: string) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const picked = value ? customers.find((c) => c.id === value) : undefined;

  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return customers;
    const digits = phoneKeyOf(text);
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(text) ||
        (digits.length >= 3 && phoneKeyOf(c.phone).includes(digits)),
    );
  }, [customers, query]);
  const shown = matches.slice(0, SHOWN);

  function pick(id: string) {
    onChange(id);
    setQuery("");
    setOpen(false);
  }

  if (picked) {
    return (
      <div className="flex h-11 items-center gap-2 rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-muted)] pl-4 pr-1.5 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{picked.name}</span>
        <button
          type="button"
          onClick={() => pick("")}
          aria-label={`Remove ${picked.name} from this bill`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
      <Input
        role="combobox"
        aria-label="Find a customer"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className="pl-10"
        placeholder="Walk-in · name or phone…"
        value={query}
        onFocus={() => setOpen(true)}
        // Options answer to mousedown, so this never beats a click on one.
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(shown.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter" && open && shown[active]) {
            e.preventDefault();
            pick(shown[active].id);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Customers"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow)]"
        >
          {shown.map((c, i) => (
            <button
              key={c.id}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c.id);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                i === active && "bg-[var(--bg-muted)]",
              )}
            >
              <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
              {c.membership !== "none" && (
                <span className="shrink-0 text-xs capitalize text-[var(--gold-soft)]">
                  {c.membership}
                </span>
              )}
              <span className="shrink-0 text-xs text-[var(--text-faint)]">{c.phone}</span>
            </button>
          ))}
          {matches.length === 0 && (
            <p className="px-3 py-2 text-sm text-[var(--text-muted)]">
              No customer found. Continue as a walk-in.
            </p>
          )}
          {matches.length > SHOWN && (
            <p className="px-3 py-1.5 text-xs text-[var(--text-faint)]">
              {matches.length - SHOWN} more, keep typing to narrow down
            </p>
          )}
        </div>
      )}
    </div>
  );
}
