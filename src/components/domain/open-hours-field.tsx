"use client";

import { Input } from "@/components/ui/input";
import { closingMins, parseOpenHours } from "@/lib/roster";

/**
 * A branch's opening and closing time. Two clocks rather than a line of text:
 * joining the queue, booking and clocking out all go by these, so "10am-10pm"
 * typed by hand would quietly leave the shop open all day.
 */
export function OpenHoursField({
  value,
  onChange,
}: {
  /** "10:00 – 22:00", as it is stored. */
  value: string;
  onChange: (value: string) => void;
}) {
  const [open = "", close = ""] = value.split(/\s*[–-]\s*/);
  const hours = parseOpenHours(value);
  const set = (from: string, to: string) => onChange(`${from} – ${to}`);
  const nextDay = !!hours && closingMins({ openHours: value }) >= 24 * 60;

  return (
    <div>
      <div className="flex items-center gap-2">
        <Input
          type="time"
          aria-label="Opening time"
          value={hours?.open ?? open}
          onChange={(e) => set(e.target.value, hours?.close ?? close)}
          className="min-w-0 px-3"
        />
        <span className="shrink-0 text-xs text-[var(--text-faint)]">to</span>
        <Input
          type="time"
          aria-label="Closing time"
          value={hours?.close ?? close}
          onChange={(e) => set(hours?.open ?? open, e.target.value)}
          className="min-w-0 px-3"
        />
      </div>
      {nextDay && (
        <p className="mt-1 text-xs text-[var(--text-faint)]">Closes the next day</p>
      )}
    </div>
  );
}
