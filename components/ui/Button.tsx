import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant =
  | "primary"
  | "gold"
  | "outline"
  | "ghost"
  | "subtle"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

const base =
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-sans font-semibold tracking-[0.015em] transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-300 ease-out active:scale-[0.975] disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variants: Record<ButtonVariant, string> = {
  primary:
    "border border-[#d24b4b]/45 bg-crimson text-ivory shadow-[0_14px_34px_-16px_rgba(184,50,50,0.95)] hover:bg-[#c83a3a] hover:shadow-[0_18px_40px_-16px_rgba(184,50,50,1)]",
  gold:
    "border border-gold-bright/40 bg-gold text-forest-950 shadow-[0_14px_34px_-18px_rgba(214,184,120,0.85)] hover:bg-gold-bright",
  outline:
    "border border-gold/45 bg-transparent text-ivory hover:border-gold hover:bg-gold/10",
  ghost:
    "border border-transparent bg-transparent text-ivory/80 hover:bg-ivory/[0.07] hover:text-ivory",
  subtle:
    "border border-gold/15 bg-forest-700/70 text-ivory hover:border-gold/35 hover:bg-forest-600/80",
  danger:
    "border border-crimson/30 bg-crimson/10 text-[#f3b4b4] hover:border-crimson/55 hover:bg-crimson/20 hover:text-ivory",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-[0.8rem]",
  md: "h-12 px-6 text-[0.86rem]",
  lg: "h-14 px-7 text-[0.92rem] sm:px-8",
  icon: "size-10 p-0",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return cn(base, variants[variant], sizes[size], fullWidth && "w-full", className);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  loadingLabel = "Working…",
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
};

export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={buttonStyles({ variant, size, fullWidth, className })} {...props}>
      {children}
    </Link>
  );
}
