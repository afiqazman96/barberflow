"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { localIso, parseIso } from "@/lib/roster";
import { cn, formatDate } from "@/lib/utils";

/**
 * Date and time fields drawn by us. The browser's own pickers open as system
 * windows that CSS can't reach: a blue, square list on Windows and something
 * else again on every phone.
 *
 * Both take and return the same strings a native input does ("2026-12-29",
 * "22:00"), so nothing that stores or checks them had to change.
 */

const TRIGGER =
  "flex h-11 w-full items-center justify-between gap-2 rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-muted)] px-4 text-left text-sm text-[var(--text)] outline-none transition focus-visible:border-[var(--gold-dim)] focus-visible:ring-2 focus-visible:ring-[var(--gold)]/20 data-[state=open]:border-[var(--gold-dim)] data-[state=open]:ring-2 data-[state=open]:ring-[var(--gold)]/20";

const CELL =
  "flex h-9 items-center justify-center rounded-lg text-sm tabular-nums outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--gold-dim)] disabled:pointer-events-none disabled:opacity-30";
const CELL_ON = "bg-[var(--gold)] font-semibold text-[var(--on-gold)]";
const CELL_OFF = "text-[var(--text)] hover:bg-[var(--bg-muted)]";

function Panel({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Popover.Content>) {
  return (
    <Popover.Portal>
      <Popover.Content
        sideOffset={6}
        collisionPadding={12}
        align="start"
        className={cn(
          "z-50 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-2xl border-[length:var(--border-width)] border-[var(--border)] bg-[var(--bg-elevated)] p-3 shadow-[var(--shadow-soft)] outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </Popover.Content>
    </Popover.Portal>
  );
}

type FieldProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** What the field is for, when no visible label points at it. */
  "aria-label"?: string;
};

// ---- Time -------------------------------------------------------------------

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const two = (n: number) => String(n).padStart(2, "0");

/** "22:00" → "10:00 PM"; anything unreadable gives null. */
function readTime(value: string) {
  const m = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!m) return null;
  const h = Number(m[1]) % 24;
  return { h, m: Number(m[2]), h12: h % 12 || 12, pm: h >= 12 };
}

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={name === "Min" ? "Minutes" : name}
      className="flex gap-2 border-t border-[var(--border)]/15 py-1.5 last:pb-0 [@media(max-height:720px)]:py-1"
    >
      <span className="w-7 shrink-0 pt-2 text-xs font-medium text-[var(--text-muted)]">
        {name}
      </span>
      <div className="grid flex-1 grid-cols-6 gap-1">{children}</div>
    </div>
  );
}

export function TimePicker({
  value: saved,
  onChange,
  commitOnClose = false,
  className,
  id,
  icon = true,
  "aria-label": ariaLabel,
}: FieldProps & {
  /** Off where the field is too narrow for it, such as the weekly roster. */
  icon?: boolean;
  /** For fields that save themselves: one change when the panel closes, not a
   * save for the hour, another for the minutes and another for AM/PM. */
  commitOnClose?: boolean;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const value = draft ?? saved;
  const time = readTime(value);
  const text = time ? `${time.h12}:${two(time.m)} ${time.pm ? "PM" : "AM"}` : "Pick a time";
  const set = (h12: number, m: number, pm: boolean) => {
    const next = `${two((h12 % 12) + (pm ? 12 : 0))}:${two(m)}`;
    if (commitOnClose) setDraft(next);
    else onChange(next);
  };

  function handleOpen(open: boolean) {
    if (open || draft === null) return;
    if (draft !== saved) onChange(draft);
    setDraft(null);
  }

  return (
    <Popover.Root onOpenChange={handleOpen}>
      <Popover.Trigger
        type="button"
        id={id}
        aria-label={ariaLabel && `${ariaLabel}, ${text}`}
        className={cn(TRIGGER, className)}
      >
        <span className={cn("truncate tabular-nums", !time && "text-[var(--text-faint)]")}>
          {text}
        </span>
        {icon && <Clock className="h-4 w-4 shrink-0 text-[var(--gold-dim)]" />}
      </Popover.Trigger>
      <Panel className="w-72" aria-label={ariaLabel ?? "Pick a time"}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p aria-live="polite" className="font-display text-base font-semibold tabular-nums">
            {text}
          </p>
          <Popover.Close className="h-8 rounded-lg bg-[var(--text)] px-4 text-xs font-semibold text-[var(--bg)] outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--gold)]">
            Done
          </Popover.Close>
        </div>
        {/* Morning and afternoon hours are separate buttons: with one shared
            set and an AM/PM switch, tapping "3" could book 3 in the morning. */}
        {[false, true].map((pm) => (
          <Row key={String(pm)} name={pm ? "PM" : "AM"}>
            {HOURS.map((h) => {
              const on = time?.h12 === h && time.pm === pm;
              return (
                <button
                  key={h}
                  type="button"
                  aria-label={`${h} ${pm ? "PM" : "AM"}`}
                  aria-pressed={on}
                  onClick={() => set(h, time?.m ?? 0, pm)}
                  className={cn(CELL, "h-8 [@media(max-height:720px)]:h-7", on ? CELL_ON : CELL_OFF)}
                >
                  {h}
                </button>
              );
            })}
          </Row>
        ))}
        <Row name="Min">
          {MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              aria-label={`${m} minutes`}
              aria-pressed={time?.m === m}
              disabled={!time}
              onClick={() => time && set(time.h12, m, time.pm)}
              className={cn(CELL, "h-8 [@media(max-height:720px)]:h-7", time?.m === m ? CELL_ON : CELL_OFF)}
            >
              {two(m)}
            </button>
          ))}
        </Row>
      </Panel>
    </Popover.Root>
  );
}

// ---- Date -------------------------------------------------------------------

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STEP: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

const shift = (iso: string, days: number) => {
  const d = parseIso(iso);
  return localIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};

export function DatePicker({
  value,
  onChange,
  min,
  max,
  className,
  id,
  "aria-label": ariaLabel,
}: FieldProps & { min?: string; max?: string }) {
  const [open, setOpen] = React.useState(false);
  /** The day the keyboard is on; the month shown is the one it falls in. */
  const [cursor, setCursor] = React.useState("");
  const grid = React.useRef<HTMLDivElement>(null);

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const text = value ? formatDate(parseIso(value)) : "Pick a date";

  function handleOpen(next: boolean) {
    if (next) {
      const today = localIso(new Date());
      setCursor(value || (inRange(today) ? today : (max ?? min ?? today)));
    }
    setOpen(next);
  }

  function pick(iso: string) {
    onChange(iso);
    setOpen(false);
  }

  function handleKey(e: React.KeyboardEvent) {
    const days = STEP[e.key];
    if (!days) return;
    e.preventDefault();
    const next = shift(cursor, days);
    if (!inRange(next)) return;
    setCursor(next);
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus(),
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpen}>
      <Popover.Trigger
        type="button"
        id={id}
        aria-label={ariaLabel && `${ariaLabel}, ${text}`}
        className={cn(TRIGGER, className)}
      >
        <span className={cn("truncate", !value && "text-[var(--text-faint)]")}>{text}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-[var(--gold-dim)]" />
      </Popover.Trigger>
      <Panel
        className="w-72"
        aria-label={ariaLabel ?? "Pick a date"}
        onOpenAutoFocus={(e) => {
          const day = grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]');
          if (!day) return;
          e.preventDefault();
          day.focus();
        }}
      >
        {cursor && (
          <Month
            gridRef={grid}
            cursor={cursor}
            value={value}
            min={min}
            max={max}
            inRange={inRange}
            onMove={setCursor}
            onPick={pick}
            onKeyDown={handleKey}
          />
        )}
      </Panel>
    </Popover.Root>
  );
}

function Month({
  gridRef,
  cursor,
  value,
  min,
  max,
  inRange,
  onMove,
  onPick,
  onKeyDown,
}: {
  gridRef: React.RefObject<HTMLDivElement | null>;
  cursor: string;
  value: string;
  min?: string;
  max?: string;
  inRange: (iso: string) => boolean;
  onMove: (iso: string) => void;
  onPick: (iso: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const at = parseIso(cursor);
  const year = at.getFullYear();
  const month = at.getMonth();
  const today = localIso(new Date());
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const first = localIso(new Date(year, month, 1));
  const last = localIso(new Date(year, month, count));

  /** Same day in the next or last month, kept inside the allowed range. */
  function turn(by: number) {
    const days = new Date(year, month + by + 1, 0).getDate();
    let iso = localIso(new Date(year, month + by, Math.min(at.getDate(), days)));
    if (min && iso < min) iso = min;
    if (max && iso > max) iso = max;
    onMove(iso);
  }

  const arrow =
    "flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] outline-none transition hover:bg-[var(--bg-muted)] hover:text-[var(--text)] focus-visible:ring-2 focus-visible:ring-[var(--gold-dim)] disabled:pointer-events-none disabled:opacity-30";

  return (
    <>
      <div className="mb-1 flex items-center gap-1">
        <p aria-live="polite" className="flex-1 pl-2 font-display text-sm font-semibold">
          {new Intl.DateTimeFormat("en-MY", { month: "short", year: "numeric" }).format(at)}
        </p>
        {inRange(today) && (
          <button
            type="button"
            onClick={() => onPick(today)}
            className="h-9 rounded-lg px-2.5 text-xs font-semibold text-[var(--gold-soft)] outline-none transition hover:bg-[var(--bg-muted)] focus-visible:ring-2 focus-visible:ring-[var(--gold-dim)]"
          >
            Today
          </button>
        )}
        <button
          type="button"
          aria-label="Previous month"
          disabled={!!min && first <= min}
          onClick={() => turn(-1)}
          className={arrow}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={!!max && last >= max}
          onClick={() => turn(1)}
          className={arrow}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--text-faint)]">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div ref={gridRef} className="grid grid-cols-7 gap-1" onKeyDown={onKeyDown}>
        {Array.from({ length: count }, (_, i) => {
          const iso = localIso(new Date(year, month, i + 1));
          return (
            <button
              key={iso}
              type="button"
              data-day={iso}
              tabIndex={iso === cursor ? 0 : -1}
              disabled={!inRange(iso)}
              aria-label={formatDate(parseIso(iso))}
              aria-pressed={iso === value}
              aria-current={iso === today ? "date" : undefined}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              onClick={() => onPick(iso)}
              className={cn(
                CELL,
                "[@media(max-height:720px)]:h-7",
                iso === value ? CELL_ON : CELL_OFF,
                iso === today && iso !== value && "font-semibold ring-1 ring-inset ring-[var(--gold-dim)]",
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}
