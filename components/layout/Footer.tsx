import { Brand } from "@/components/layout/Brand";
import { CreatorCredit } from "@/components/layout/CreatorCredit";
import { GROUP_NAME } from "@/lib/group";

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-gold/12 bg-forest-950/55">
      <div className="site-container py-8 sm:py-9">
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <Brand />
          <p className="max-w-xs font-serif text-[1rem] italic leading-snug text-gold-bright/85">
            {GROUP_NAME}
          </p>
        </div>

        <div className="fine-rule my-5" />

        <div className="flex flex-col items-center gap-3 text-center">
          <p className="flex items-center gap-2 text-[0.72rem] leading-5 text-sage/60">
            <span aria-hidden="true" className="size-1 rounded-full bg-gold/60" />© 2026
            Christmas Friend
          </p>
          {/* Creator credit sits at the very bottom of every page. */}
          <CreatorCredit />
        </div>
      </div>
    </footer>
  );
}
