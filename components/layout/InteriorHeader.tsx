import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/layout/Brand";

interface InteriorHeaderProps {
  backHref?: string;
  backLabel?: string;
  right?: ReactNode;
}

export function InteriorHeader({
  backHref,
  backLabel = "Back home",
  right,
}: InteriorHeaderProps) {
  return (
    <header className="relative z-30 border-b border-gold/10 bg-forest-950/25 backdrop-blur-sm">
      <div className="site-container flex min-h-[4.85rem] flex-wrap items-center justify-between gap-3 py-4 sm:min-h-[5.25rem]">
        <div className="flex items-center gap-5 sm:gap-8">
          <Brand />
          {backHref ? (
            <Link
              href={backHref}
              className="hidden items-center gap-2 text-[0.8rem] font-medium text-sage transition-colors hover:text-ivory sm:inline-flex"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              {backLabel}
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {right}
          {backHref ? (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-sage transition-colors hover:text-ivory sm:hidden"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              {backLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
