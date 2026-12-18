import Link from "next/link";
import { cn } from "@/lib/utils/cn";

interface BrandProps {
  className?: string;
  compact?: boolean;
  onNavigate?: () => void;
}

export function Brand({ className, compact = false, onNavigate }: BrandProps) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      aria-label="Christmas Friend 2026 — home"
      className={cn("group inline-flex shrink-0 items-center gap-3", className)}
    >
      <span className="relative grid size-10 place-items-center rounded-full border border-gold/45 bg-forest-800/70 font-serif text-[0.96rem] font-semibold italic text-gold shadow-[inset_0_1px_0_rgba(245,235,215,0.1),0_8px_24px_-12px_rgba(0,0,0,0.7)] transition duration-300 group-hover:border-gold group-hover:bg-forest-700">
        CF
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 size-1.5 rounded-full bg-gold shadow-[0_0_10px_rgba(214,184,120,0.8)]"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[1.18rem] font-medium tracking-[0.015em] text-ivory transition-colors group-hover:text-gold-bright">
          Christmas Friend
        </span>
        {!compact ? (
          <span className="mt-1.5 hidden text-[0.52rem] font-semibold uppercase tracking-[0.32em] text-gold/75 min-[380px]:block">
            Twenty Twenty-Six
          </span>
        ) : null}
      </span>
    </Link>
  );
}
