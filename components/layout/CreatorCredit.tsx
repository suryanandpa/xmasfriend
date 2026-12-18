import Image from "next/image";
import { cn } from "@/lib/utils/cn";

/**
 * Creator credit with the real photograph from `SuryaNand Image/SuryaNand.jpg`
 * (copied byte-for-byte to `public/suryanand.jpg`). `unoptimized` keeps the
 * original image and avoids any build-time image dependency.
 */
export function CreatorCredit({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-4 rounded-2xl border border-gold/30 bg-gradient-to-b from-forest-700/70 to-forest-800/85 px-5 py-4 text-left shadow-[0_18px_45px_-25px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(245,235,215,0.08)] sm:gap-5 sm:px-6 sm:py-5",
        className,
      )}
    >
      <span className="relative inline-flex size-14 shrink-0 overflow-hidden rounded-full border-2 border-gold bg-forest-700 p-[3px] shadow-[0_0_0_4px_rgba(214,184,120,0.12),0_10px_24px_-10px_rgba(0,0,0,0.9)] sm:size-16">
        <Image
          src="/suryanand.jpg"
          alt="SuryaNand"
          width={128}
          height={128}
          unoptimized
          className="size-full rounded-full object-cover"
        />
      </span>
      <span className="flex min-w-0 flex-col items-start gap-1">
        <span className="text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-gold/80">
          Creator
        </span>
        <span className="text-lg font-semibold leading-snug text-ivory sm:text-xl">
          Made with <span aria-hidden="true" className="text-[#e06060]">❤️</span> by SuryaNand
        </span>
      </span>
    </div>
  );
}
