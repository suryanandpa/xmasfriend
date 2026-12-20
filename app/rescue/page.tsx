import type { Metadata } from "next";
import { Suspense } from "react";
import { ChristmasBackground } from "@/components/christmas/ChristmasBackground";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Footer } from "@/components/layout/Footer";
import { Brand } from "@/components/layout/Brand";
import { RescueOpen } from "@/components/rescue/RescueOpen";
import { Card } from "@/components/ui/Card";
import { Reveal } from "@/components/ui/Reveal";
import { GROUP_NAME, PRODUCT_NAME } from "@/lib/group";

export const metadata: Metadata = {
  title: "Open Your Page",
  description: "Open your Christmas Friend page on this device.",
  robots: { index: false, follow: false },
};

export default function RescuePage() {
  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-900">
      <ChristmasBackground variant="hero" showOrnaments showPine />
      <Snowfall count={24} seed={20261226} />

      <header className="relative z-30 border-b border-gold/10 bg-forest-950/25 backdrop-blur-sm">
        <div className="site-container flex min-h-[4.85rem] items-center py-4 sm:min-h-[5.25rem]">
          <Brand />
        </div>
      </header>

      <main id="main" className="relative z-10 flex flex-1 items-center">
        <section className="site-container py-10 sm:py-14">
          <div className="mx-auto max-w-xl text-center">
            <Reveal>
              <p className="eyebrow">{PRODUCT_NAME}</p>
              <h1 className="mt-3 break-words font-serif text-[clamp(2.5rem,8vw,4.2rem)] font-medium leading-[1] tracking-[-0.02em] text-ivory [overflow-wrap:anywhere]">
                {GROUP_NAME}
              </h1>
              <p className="mt-4 text-[1.02rem] leading-7 text-sage">
                Tap below to open your page on this device.
              </p>
            </Reveal>

            <Reveal delay={0.08} className="mt-7">
              <Card tone="highlight" className="overflow-hidden p-5 sm:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/75 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-gold/[0.08] blur-3xl"
                />
                <div className="relative py-1">
                  <Suspense
                    fallback={
                      <div
                        aria-hidden="true"
                        className="mx-auto h-14 w-full animate-pulse rounded-full bg-gold/15"
                      />
                    }
                  >
                    <RescueOpen />
                  </Suspense>
                </div>
              </Card>
            </Reveal>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
