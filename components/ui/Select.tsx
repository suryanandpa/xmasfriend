import { ChevronDown } from "lucide-react";
import { useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  hideLabel?: boolean;
}

export function Select({
  label,
  hint,
  hideLabel = false,
  className,
  id,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;

  return (
    <div className="w-full">
      <label
        htmlFor={selectId}
        className={cn(
          "mb-2 block text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ivory/75",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          aria-describedby={hintId}
          className={cn(
            "h-[3.25rem] w-full appearance-none rounded-xl border border-gold/20 bg-forest-950/55 pl-4 pr-11 text-[0.95rem] text-ivory outline-none transition duration-200 hover:border-gold/35 focus:border-gold/65 focus:bg-forest-950/75 focus:ring-4 focus:ring-gold/10 disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-gold/70"
        />
      </div>
      {hint ? (
        <p id={hintId} className="mt-2 text-[0.82rem] leading-5 text-sage">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
