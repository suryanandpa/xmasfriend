"use client";

import { AnimatePresence } from "framer-motion";
import { AlertCircle, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ChristmasBackground } from "@/components/christmas/ChristmasBackground";
import { GiftReveal } from "@/components/christmas/GiftReveal";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Footer } from "@/components/layout/Footer";
import { InteriorHeader } from "@/components/layout/InteriorHeader";
import { ParticipantList } from "@/components/participant/ParticipantList";
import { RoomStatus } from "@/components/participant/RoomStatus";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Reveal } from "@/components/ui/Reveal";
import { PRODUCT_NAME } from "@/lib/group";
import { participantService } from "@/lib/services/participant-service";
import {
  getServiceErrorMessage,
  type ParticipantIdentity,
  type PublicRoom,
  type SessionSnapshot,
} from "@/lib/types";

type LoadState = "loading" | "ready" | "error";

export function RoomView() {
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [revealOpen, setRevealOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const next = await participantService.getSession();
        if (cancelled) return;
        setSnapshot(next);
        setLoadError(null);
        setLoadState("ready");
      } catch (error) {
        if (cancelled) return;
        setLoadError(getServiceErrorMessage(error));
        setLoadState("error");
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const retry = () => {
    setLoadState("loading");
    setLoadError(null);
    setReloadToken((token) => token + 1);
  };

  const handleCloseReveal = useCallback(() => {
    setRevealOpen(false);
  }, []);

  const handleRevealed = useCallback(() => {
    setSnapshot((current) =>
      current?.participant
        ? {
            ...current,
            participant: { ...current.participant, giftOpened: true },
          }
        : current,
    );
  }, []);

  const participant = snapshot?.participant ?? null;
  const room = snapshot?.room ?? null;

  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-900">
      <ChristmasBackground variant="page" showOrnaments showPine={false} />
      <Snowfall count={26} seed={1225} />

      <InteriorHeader backHref="/" backLabel="Home" />

      <main id="main" className="relative z-10 flex-1">
        {loadState === "loading" ? (
          <RoomSkeleton />
        ) : loadState === "error" ? (
          <RoomError message={loadError} onRetry={retry} />
        ) : !snapshot || !room ? (
          <RoomError message={null} onRetry={retry} />
        ) : !participant ? (
          <NotJoined room={room} />
        ) : (
          <RoomContent
            room={room}
            me={participant}
            onOpenGift={() => setRevealOpen(true)}
          />
        )}
      </main>

      <Footer />

      <AnimatePresence>
        {revealOpen && room && participant && room.drawFinalised ? (
          <GiftReveal
            key="gift-reveal"
            groupName={room.groupName}
            alreadyOpened={participant.giftOpened}
            onClose={handleCloseReveal}
            onRevealed={handleRevealed}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function RoomSkeleton() {
  return (
    <div
      className="site-container py-10 sm:py-14"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading…</span>
      <div className="mx-auto h-4 w-36 animate-pulse rounded-full bg-gold/15" />
      <div className="mx-auto mt-5 h-14 w-[76%] max-w-sm animate-pulse rounded-2xl bg-forest-700/60" />
      <div className="mx-auto mt-3 h-5 w-52 animate-pulse rounded-full bg-forest-700/40" />
      <div className="mx-auto mt-9 h-72 max-w-xl animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/35" />
    </div>
  );
}

function RoomError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="site-container py-16 sm:py-24">
      <Card className="mx-auto max-w-lg p-7 text-center sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-full border border-crimson/45 bg-crimson/15 text-[#f3b4b4]">
          <AlertCircle aria-hidden="true" className="size-6" />
        </div>
        <h1 className="mt-5 font-serif text-[2.2rem] font-medium leading-[1.04]">
          Couldn’t load your page.
        </h1>
        <p role="alert" className="mt-3 text-[0.92rem] leading-6 text-sage">
          {message ?? "Something went wrong just now. Please try again in a moment."}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="gold" onClick={onRetry}>
            Try Again
          </Button>
          <ButtonLink href="/" variant="outline">
            Home
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}

function NotJoined({ room }: { room: PublicRoom }) {
  const isOpen = room.status === "open";

  return (
    <div className="site-container py-10 sm:py-16">
      <Reveal className="mx-auto max-w-xl">
        <Card tone="highlight" className="overflow-hidden p-6 text-center sm:p-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/75 to-transparent"
          />
          <div className="relative">
            <h1 className="break-words font-serif text-[2.2rem] font-medium leading-[1.02] tracking-[-0.012em] sm:text-[2.6rem] [overflow-wrap:anywhere]">
              {room.groupName}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-[0.96rem] leading-7 text-sage">
              {isOpen
                ? "Type your name on the home page to join."
                : "Joining is closed."}
            </p>
            <div className="mt-7 flex justify-center">
              <ButtonLink href="/" variant="gold" size="lg" className="group w-full sm:w-auto">
                Go to Home
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                />
              </ButtonLink>
            </div>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}

interface RoomContentProps {
  room: PublicRoom;
  me: ParticipantIdentity;
  onOpenGift: () => void;
}

function RoomContent({ room, me, onOpenGift }: RoomContentProps) {
  return (
    <div className="site-container py-9 sm:py-12 lg:py-14">
      <Reveal>
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">{PRODUCT_NAME}</p>
          <h1 className="mt-3 break-words font-serif text-[clamp(2.4rem,8vw,4rem)] font-medium leading-[1] tracking-[-0.02em] text-ivory [overflow-wrap:anywhere]">
            Hi, {me.name}
          </h1>
          <p className="mt-3 font-serif text-[1.1rem] italic text-gold-bright/85 sm:text-[1.2rem]">
            {room.groupName}
          </p>
        </div>
      </Reveal>

      <Reveal delay={0.06} className="mx-auto mt-8 max-w-xl">
        <RoomStatus room={room} onOpenGift={onOpenGift} />
      </Reveal>

      <Reveal delay={0.12} className="mx-auto mt-5 max-w-xl">
        <Card className="overflow-hidden p-5 sm:p-6">
          <ParticipantList participants={room.participants} />
        </Card>
      </Reveal>
    </div>
  );
}
