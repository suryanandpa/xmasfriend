"use client";

import { AlertCircle, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ChristmasBackground } from "@/components/christmas/ChristmasBackground";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Reveal } from "@/components/ui/Reveal";
import { GROUP_NAME, normaliseDisplayName, PRODUCT_NAME } from "@/lib/group";
import { participantService } from "@/lib/services/participant-service";
import {
  getServiceErrorMessage,
  MAX_NAME_LENGTH,
  type SessionSnapshot,
} from "@/lib/types";

type LoadState = "loading" | "ready" | "error";

/** Mirrors the server-side name policy so mistakes are caught before a request is sent. */
function validateName(raw: string): string | null {
  const name = normaliseDisplayName(raw);
  if (!name) return "Please enter your name.";
  if (name.length < 2) return "Please enter your full name.";
  if (name.length > MAX_NAME_LENGTH) {
    return `Keep your name to ${MAX_NAME_LENGTH} characters or fewer.`;
  }
  if (!/\p{L}/u.test(name)) return "Please enter your name using letters.";
  return null;
}

export function LandingExperience() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);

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

  const retryLoad = () => {
    setLoadState("loading");
    setLoadError(null);
    setReloadToken((token) => token + 1);
  };

  const handleJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (joinBusy) return;

    const validation = validateName(name);
    if (validation) {
      setNameError(validation);
      return;
    }

    setNameError(null);
    setJoinError(null);
    setJoinBusy(true);
    try {
      await participantService.joinGroup(name);
      router.push("/room");
    } catch (error) {
      const message = getServiceErrorMessage(error);
      // A valid cookie may have appeared in another tab; refresh into the joined view.
      try {
        const next = await participantService.getSession();
        if (next.participant) {
          setSnapshot(next);
          router.push("/room");
          return;
        }
      } catch {
        // Fall through and show the original message.
      }
      setJoinError(message);
    } finally {
      setJoinBusy(false);
    }
  };

  const participant = snapshot?.participant ?? null;
  const room = snapshot?.room ?? null;
  const groupName = room?.groupName ?? GROUP_NAME;

  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-900">
      <ChristmasBackground variant="hero" showOrnaments showPine />
      <Snowfall count={30} seed={20261225} />

      <SiteHeader />

      <main id="main" className="relative z-10 flex flex-1 items-center">
        <section className="site-container py-10 sm:py-14">
          <div className="mx-auto max-w-xl text-center">
            <Reveal>
              <p className="eyebrow">{PRODUCT_NAME}</p>
              <h1 className="mt-3 break-words font-serif text-[clamp(2.5rem,8vw,4.2rem)] font-medium leading-[1] tracking-[-0.02em] text-ivory [overflow-wrap:anywhere]">
                {groupName}
              </h1>
              <p className="mt-4 text-[1.02rem] leading-7 text-sage">
                Type your name to join.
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

                <div className="relative">
                  {loadState === "loading" ? (
                    <LandingSkeleton />
                  ) : loadState === "error" ? (
                    <LoadError message={loadError} onRetry={retryLoad} />
                  ) : participant ? (
                    <div className="py-1 text-center">
                      <p className="text-[0.95rem] leading-6 text-sage">
                        You&rsquo;re in as{" "}
                        <span className="font-medium text-ivory">{participant.name}</span>.
                      </p>
                      <Button
                        variant="gold"
                        size="lg"
                        fullWidth
                        onClick={() => router.push("/room")}
                        className="group mt-4"
                      >
                        {room?.drawFinalised ? "See Your Christmas Friend" : "Open Your Page"}
                        <ArrowRight
                          aria-hidden="true"
                          className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </Button>
                    </div>
                  ) : room && room.status !== "open" ? (
                    <p className="py-3 text-center font-serif text-[1.9rem] font-medium leading-tight text-ivory">
                      Joining is closed.
                    </p>
                  ) : (
                    <form onSubmit={handleJoin} noValidate>
                      <Input
                        aria-label="Your name"
                        placeholder="Your name"
                        value={name}
                        onChange={(event) => {
                          setName(event.target.value);
                          if (nameError) setNameError(null);
                          if (joinError) setJoinError(null);
                        }}
                        error={nameError}
                        autoComplete="name"
                        autoCapitalize="words"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="go"
                        disabled={joinBusy}
                        className="h-14 text-center text-[1.05rem]"
                      />

                      {joinError ? (
                        <p
                          role="alert"
                          className="mt-3 flex items-start gap-2.5 rounded-xl border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-left text-[0.82rem] leading-5 text-[#f3b4b4]"
                        >
                          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                          <span>{joinError}</span>
                        </p>
                      ) : null}

                      <Button
                        type="submit"
                        variant="gold"
                        size="lg"
                        fullWidth
                        loading={joinBusy}
                        loadingLabel="Joining…"
                        className="mt-3.5 text-[1rem]"
                      >
                        Join
                      </Button>
                    </form>
                  )}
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

function LandingSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="py-1">
      <span className="sr-only">Loading…</span>
      <div className="mx-auto h-14 w-full animate-pulse rounded-xl border border-gold/10 bg-forest-950/40" />
      <div className="mt-3.5 h-14 w-full animate-pulse rounded-full bg-gold/15" />
    </div>
  );
}

function LoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="py-2 text-center">
      <div className="mx-auto grid size-12 place-items-center rounded-full border border-crimson/45 bg-crimson/15 text-[#f3b4b4]">
        <AlertCircle aria-hidden="true" className="size-5" />
      </div>
      <p role="alert" className="mx-auto mt-3 max-w-sm text-[0.92rem] leading-6 text-sage">
        {message ?? "Something went wrong. Please try again."}
      </p>
      <Button variant="gold" size="md" onClick={onRetry} className="mt-5">
        Try Again
      </Button>
    </div>
  );
}
