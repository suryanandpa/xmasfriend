import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string | null;
  leadingIcon?: ReactNode;
}

export function Input({
  label,
  hint,
  error,
  leadingIcon,
  className,
  id,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-2 block text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ivory/75"
        >
          {label}
        </label>
      ) : null}

      <div className="relative">
        {leadingIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2 items-center text-gold/65"
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-[3.25rem] w-full rounded-xl border bg-forest-950/55 px-4 text-[0.98rem] text-ivory shadow-[inset_0_1px_0_rgba(245,235,215,0.04)] outline-none transition duration-200 placeholder:text-sage/40 hover:border-gold/30 focus:border-gold/65 focus:bg-forest-950/75 focus:outline-none focus:ring-4 focus:ring-gold/10 disabled:cursor-not-allowed disabled:opacity-55",
            leadingIcon ? "pl-11" : undefined,
            error ? "border-crimson/70 focus:border-crimson focus:ring-crimson/10" : "border-gold/20",
            className,
          )}
          {...props}
        />
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-[0.82rem] leading-5 text-[#f3b4b4]">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-2 text-[0.82rem] leading-5 text-sage">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
