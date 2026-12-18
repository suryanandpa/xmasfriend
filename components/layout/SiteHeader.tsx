import { Brand } from "@/components/layout/Brand";
import { GROUP_NAME } from "@/lib/group";

/** Minimal header for the landing page: brand + the group's name. No navigation clutter. */
export function SiteHeader() {
  return (
    <header className="relative z-30 border-b border-gold/10 bg-forest-950/25 backdrop-blur-sm">
      <div className="site-container flex min-h-[4.85rem] flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3.5">
        <Brand />
        <p className="font-serif text-[1rem] italic leading-tight text-gold-bright/90 sm:text-[1.12rem]">
          {GROUP_NAME}
        </p>
      </div>
    </header>
  );
}
