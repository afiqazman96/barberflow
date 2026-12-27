import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-muted)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] outline-none transition focus:border-[var(--gold-dim)] focus:ring-2 focus:ring-[var(--gold)]/20",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn("mb-1.5 block text-xs font-medium text-[var(--text-muted)]", className)}
    {...props}
  />
));
Label.displayName = "Label";

/** A field with its name above it, tied together, and an optional line below
 * saying what to put there. */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactElement<{ id?: string }>;
}) {
  const id = React.useId();
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id}>{label}</Label>
      {React.cloneElement(children, { id })}
      {hint && <p className="mt-1 text-xs text-[var(--text-faint)]">{hint}</p>}
    </div>
  );
}

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[88px] w-full rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-muted)] px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-faint)] outline-none transition focus:border-[var(--gold-dim)] focus:ring-2 focus:ring-[var(--gold)]/20",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

// Radix reserves the empty string for "nothing selected" and refuses an
// `<Select.Item value="">`, but several call sites genuinely use "" as a
// real option (e.g. "Walk-in", "Unassigned", "Any barber") — this sentinel
// stands in for "" everywhere it crosses the Radix boundary so those
// options keep working, invisibly to every call site.
const EMPTY_VALUE = "__barberflow_select_empty__";
const toRadixValue = (v: string | undefined) => (v === "" ? EMPTY_VALUE : v);
const fromRadixValue = (v: string) => (v === EMPTY_VALUE ? "" : v);

type OptionElement = React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>>;

/**
 * A `<select>`/`<option>`-shaped API (same `value`/`onChange`/children as a
 * native select, so every existing call site needed zero changes) backed by
 * Radix Select — the native element's own open-dropdown popup is OS chrome
 * that plain CSS can't restyle, which is why it kept showing a default blue
 * highlight no matter what the closed control looked like.
 */
/** The options, including any grouped in a fragment by a condition: left out,
 * the box shows nothing and opens empty. */
function optionsIn(children: React.ReactNode): OptionElement[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) return [];
    if (child.type === React.Fragment) return optionsIn(child.props.children);
    return child.type === "option" ? [child as OptionElement] : [];
  });
}

export function Select({
  className,
  children,
  value,
  onChange,
  disabled,
  name,
  id,
  "aria-label": ariaLabel,
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const options = optionsIn(children);

  return (
    <SelectPrimitive.Root
      value={value !== undefined ? toRadixValue(String(value)) : undefined}
      onValueChange={(v) =>
        onChange?.({ target: { value: fromRadixValue(v) } } as React.ChangeEvent<HTMLSelectElement>)
      }
      disabled={disabled}
      name={name}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-xl border-[var(--border-width)] border-[var(--border)] bg-[var(--bg-muted)] px-4 text-left text-sm text-[var(--text)] outline-none transition focus:border-[var(--gold-dim)] focus:ring-2 focus:ring-[var(--gold)]/20 [&>span]:truncate disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        {/* Value drops its own className, so the trigger does the truncating. */}
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--gold-dim)]" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[min(24rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border-[length:var(--border-width)] border-[var(--border)] bg-[var(--bg-elevated)] p-1 shadow-[var(--shadow-soft)]"
        >
          <SelectPrimitive.Viewport>
            {options.map((opt, i) => {
              const raw = opt.props.value;
              const rawValue = raw !== undefined ? String(raw) : String(opt.props.children);
              const optValue = rawValue === "" ? EMPTY_VALUE : rawValue;
              return (
                <SelectPrimitive.Item
                  key={`${optValue}-${i}`}
                  value={optValue}
                  disabled={opt.props.disabled}
                  className="relative flex cursor-pointer scroll-my-1 select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm text-[var(--text)] outline-none transition data-[highlighted]:bg-[var(--gold)]/12 data-[highlighted]:text-[var(--gold-dim)] data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
                >
                  <SelectPrimitive.ItemIndicator className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                    <Check className="h-3.5 w-3.5 text-[var(--gold-soft)]" />
                  </SelectPrimitive.ItemIndicator>
                  <SelectPrimitive.ItemText>{opt.props.children}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              );
            })}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
