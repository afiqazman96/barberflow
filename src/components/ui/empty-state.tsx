import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The "nothing here yet" filler for a list/card that has no rows — an icon
 * plus a short title and (optionally) a one-line hint of what will show up
 * once there's data, instead of a bare line of muted text. Kept calm (soft
 * gold tint, no loud color) since this is a non-event, not something to
 * celebrate or alarm over.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2.5 py-8 text-center", className)}>
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--gold)]/10 text-[var(--gold-soft)]">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div className="space-y-0.5">
        <p className="text-sm font-medium text-[var(--text-muted)]">{title}</p>
        {description && (
          <p className="max-w-56 text-xs text-[var(--text-faint)]">{description}</p>
        )}
      </div>
    </div>
  );
}
