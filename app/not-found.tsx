import { ArrowLeft, Gift, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { ChristmasBackground } from "@/components/christmas/ChristmasBackground";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Footer } from "@/components/layout/Footer";
import { InteriorHeader } from "@/components/layout/InteriorHeader";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-900">
      <ChristmasBackground variant="page" showOrnaments showPine />
      <Snowfall count={26} seed={4041} />

      <InteriorHeader backHref="/" backLabel="Back home" />

      <main
        id="main"
        className="site-container relative z-10 flex flex-1 items-center justify-center py-14 sm:py-20"
      >
        <div className="relative w-full max-w-xl overflow-hidden rounded-[2rem] border border-gold/25 bg-[radial-gradient(ellipse_at_15%_0%,rgba(214,184,120,0.16),transparent_45%),radial-gradient(ellipse_at_90%_100%,rgba(184,50,50,0.14),transparent_44%),linear-gradient(135deg,#17382b_0%,#102b21_58%,#0d251d_100%)] px-6 py-12 text-center shadow-[0_50px_120px_-50px_rgba(0,0,0,0.95)] sm:px-10 sm:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-gold/75 to-transparent"
          />
          <Sparkles
            aria-hidden="true"
            className="absolute left-[12%] top-[18%] hidden size-4 text-gold/45 sm:block"
          />
          <Sparkles
            aria-hidden="true"
            className="absolute right-[14%] top-[28%] hidden size-5 text-gold/35 sm:block"
          />

          <div className="relative">
            <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold">
              <Gift aria-hidden="true" className="size-6" strokeWidth={1.5} />
            </div>
            <p className="eyebrow mt-6">404 · A wrong turn in the snow</p>
            <h1 className="mt-4 font-serif text-[clamp(2.55rem,9vw,4rem)] font-medium leading-[0.96] tracking-[-0.02em] text-ivory">
              This page has{" "}
              <span className="italic text-gold-bright">wandered off.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-md text-[0.96rem] leading-7 text-sage">
              The path you followed doesn’t lead anywhere here. Head back to the warm lights
              and start again from the beginning.
            </p>

            <div className="mt-8 flex justify-center">
              <ButtonLink href="/" variant="gold" size="lg" className="group w-full sm:w-auto">
                <ArrowLeft
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:-translate-x-1"
                />
                Back to Christmas Friend
              </ButtonLink>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
