"use client";

import {
  AlertCircle,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChristmasBackground } from "@/components/christmas/ChristmasBackground";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Footer } from "@/components/layout/Footer";
import { InteriorHeader } from "@/components/layout/InteriorHeader";
import { ConstraintManager } from "@/components/organizer/ConstraintManager";
import { DrawControls } from "@/components/organizer/DrawControls";
import { OrganizerOverview } from "@/components/organizer/OrganizerOverview";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Reveal } from "@/components/ui/Reveal";
import { useToast } from "@/components/ui/Toast";
import { participantNameKey } from "@/lib/group";
import { organizerService } from "@/lib/services/organizer-service";
import { participantService } from "@/lib/services/participant-service";
import {
  getServiceError,
  getServiceErrorMessage,
  type OrganizerRoom,
  type ParticipantIdentity,
} from "@/lib/types";

type AuthPhase = "checking" | "check-error" | "locked" | "unlocked";
type DataState = "loading" | "ready" | "error";

export function OrganizerDashboard() {
  const { toast } = useToast();

  const [phase, setPhase] = useState<AuthPhase>("checking");
  const [configured, setConfigured] = useState(true);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState(0);

  const [passphrase, setPassphrase] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [dataState, setDataState] = useState<DataState>("loading");
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataToken, setDataToken] = useState(0);
  const [room, setRoom] = useState<OrganizerRoom | null>(null);
  const [me, setMe] = useState<ParticipantIdentity | null>(null);

  // 1. Ask the server whether this browser already holds an organiser session.
  useEffect(() => {
    let cancelled = false;

    organizerService
      .getAuthState()
      .then((state) => {
        if (cancelled) return;
        setConfigured(state.configured);
        setPhase(state.authenticated ? "unlocked" : "locked");
      })
      .catch((error) => {
        if (cancelled) return;
        setCheckError(getServiceErrorMessage(error));
        setPhase("check-error");
      });

    return () => {
      cancelled = true;
    };
  }, [authToken]);

  // 2. Once unlocked, load organiser data and (separately) this browser's participant seat.
  useEffect(() => {
    if (phase !== "unlocked") return;
    let cancelled = false;

    const load = async () => {
      setDataState("loading");
      setDataError(null);
      try {
        const [nextRoom, session] = await Promise.all([
          organizerService.getOrganizerRoom(),
          participantService.getSession().catch(() => null),
        ]);
        if (cancelled) return;
        setRoom(nextRoom);
        setMe(session?.participant ?? null);
        setDataState("ready");
      } catch (error) {
        if (cancelled) return;
        const serviceError = getServiceError(error);
        if (serviceError?.code === "UNAUTHORIZED") {
          setRoom(null);
          setMe(null);
          setLoginError(null);
          setPhase("locked");
          return;
        }
        setDataError(getServiceErrorMessage(error));
        setDataState("error");
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [phase, dataToken]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loginBusy) return;
    if (!passphrase.trim()) {
      setLoginError("Enter the organiser passphrase.");
      return;
    }

    setLoginBusy(true);
    setLoginError(null);
    try {
      await organizerService.login(passphrase);
      setPassphrase("");
      setLoginError(null);
      setDataToken((token) => token + 1);
      setPhase("unlocked");
    } catch (error) {
      const serviceError = getServiceError(error);
      if (serviceError?.code === "NOT_CONFIGURED") setConfigured(false);
      setLoginError(getServiceErrorMessage(error));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await organizerService.logout();
      setRoom(null);
      setMe(null);
      setPassphrase("");
      setLoginError(null);
      setDataState("loading");
      setPhase("locked");
      toast({
        title: "Signed out",
        description: "Organiser access is locked on this browser again.",
        variant: "info",
      });
    } catch (error) {
      toast({
        title: "Couldn’t sign out",
        description: getServiceErrorMessage(error),
        variant: "error",
      });
    } finally {
      setLoggingOut(false);
    }
  };

  const handleRoomUpdated = useCallback((nextRoom: OrganizerRoom) => {
    setRoom(nextRoom);
  }, []);

  const retryAuthCheck = () => {
    setPhase("checking");
    setCheckError(null);
    setAuthToken((token) => token + 1);
  };

  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-900">
      <ChristmasBackground variant="page" showOrnaments showPine={false} />
      <Snowfall count={24} seed={7331} />

      <InteriorHeader
        backHref="/"
        backLabel="Back to the site"
        right={
          phase === "unlocked" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleLogout()}
              loading={loggingOut}
              loadingLabel="Signing out…"
              aria-label="Log out of organiser access"
            >
              <LogOut aria-hidden="true" className="size-3.5" />
              Log out
            </Button>
          ) : undefined
        }
      />

      <main id="main" className="relative z-10 flex-1">
        {phase === "checking" ? (
          <GateSkeleton />
        ) : phase === "check-error" ? (
          <GateError message={checkError} onRetry={retryAuthCheck} />
        ) : phase === "locked" ? (
          <OrganizerGate
            configured={configured}
            passphrase={passphrase}
            onPassphraseChange={(value) => {
              setPassphrase(value);
              if (loginError) setLoginError(null);
            }}
            error={loginError}
            busy={loginBusy}
            onSubmit={handleLogin}
          />
        ) : dataState === "loading" ? (
          <OrganizerSkeleton />
        ) : dataState === "error" || !room ? (
          <GateError
            message={dataError}
            title="We couldn’t open the studio."
            onRetry={() => setDataToken((token) => token + 1)}
          />
        ) : (
          <OrganizerContent
            room={room}
            me={me}
            onRoomUpdated={handleRoomUpdated}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}

function GateSkeleton() {
  return (
    <div
      className="site-container py-16 sm:py-24"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Checking organiser access…</span>
      <div className="mx-auto max-w-md animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/30 px-6 py-10">
        <div className="mx-auto size-14 rounded-full bg-gold/15" />
        <div className="mx-auto mt-5 h-3 w-24 rounded-full bg-gold/15" />
        <div className="mx-auto mt-4 h-9 w-3/4 rounded-xl bg-forest-700/60" />
        <div className="mx-auto mt-3 h-4 w-5/6 rounded-full bg-forest-700/40" />
        <div className="mt-7 h-[3.25rem] w-full rounded-xl bg-forest-950/40" />
        <div className="mt-4 h-14 w-full rounded-full bg-gold/15" />
      </div>
    </div>
  );
}

function OrganizerGate({
  configured,
  passphrase,
  onPassphraseChange,
  error,
  busy,
  onSubmit,
}: {
  configured: boolean;
  passphrase: string;
  onPassphraseChange: (value: string) => void;
  error: string | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="site-container py-12 sm:py-20">
      <Reveal className="mx-auto max-w-md">
        <Card tone="highlight" className="overflow-hidden p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/75 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-gold/[0.08] blur-3xl"
          />
          <div className="relative text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold">
              <LockKeyhole aria-hidden="true" className="size-6" strokeWidth={1.5} />
            </div>
            <p className="eyebrow mt-5">Private entrance</p>
            <h1 className="mt-2 font-serif text-[2.2rem] font-medium leading-[1.03] tracking-[-0.012em] text-ivory sm:text-[2.5rem]">
              Organiser access
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-[0.9rem] leading-6 text-sage">
              {configured
                ? "Enter the passphrase to manage the group and the draw."
                : "Organiser access isn’t configured on this server yet. Set ORGANIZER_PASSPHRASE in the server environment and restart."}
            </p>

            <form onSubmit={onSubmit} noValidate className="mt-6 text-left">
              <Input
                label="Passphrase"
                type="password"
                placeholder="Enter passphrase"
                value={passphrase}
                onChange={(event) => onPassphraseChange(event.target.value)}
                error={error}
                autoComplete="current-password"
                leadingIcon={<LockKeyhole aria-hidden="true" className="size-4" />}
                disabled={busy}
              />
              <Button
                type="submit"
                variant="gold"
                size="lg"
                fullWidth
                loading={busy}
                loadingLabel="Checking…"
                className="mt-4"
              >
                Unlock
              </Button>
            </form>

            <p className="mt-4 flex items-center justify-center gap-2 text-[0.74rem] leading-5 text-sage/60">
              <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0 text-gold/65" />
              Separate from your participant page.
            </p>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}

function GateError({
  message,
  title = "We couldn’t check organiser access.",
  onRetry,
}: {
  message: string | null;
  title?: string;
  onRetry: () => void;
}) {
  return (
    <div className="site-container py-16 sm:py-24">
      <Card className="mx-auto max-w-lg p-7 text-center sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-full border border-crimson/45 bg-crimson/15 text-[#f3b4b4]">
          <AlertCircle aria-hidden="true" className="size-6" />
        </div>
        <p className="eyebrow mt-5">Something went wrong</p>
        <h1 className="mt-3 font-serif text-[2.3rem] font-medium leading-[1.04]">{title}</h1>
        <p role="alert" className="mt-3 text-[0.92rem] leading-6 text-sage">
          {message ?? "Something went wrong just now. Please try again in a moment."}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="gold" onClick={onRetry}>
            Try Again
          </Button>
          <ButtonLink href="/" variant="outline">
            Back Home
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}

function OrganizerSkeleton() {
  return (
    <div
      className="site-container py-10 sm:py-14 lg:py-16"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading…</span>
      <div className="mx-auto h-3 w-32 animate-pulse rounded-full bg-gold/15 sm:mx-0" />
      <div className="mx-auto mt-5 h-14 w-[82%] max-w-xl animate-pulse rounded-2xl bg-forest-700/60 sm:mx-0" />
      <div className="mx-auto mt-3 h-5 w-[58%] max-w-md animate-pulse rounded-full bg-forest-700/40 sm:mx-0" />
      <div className="mt-10 grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-5">
          <div className="h-72 animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/35" />
          <div className="h-72 animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/30" />
        </div>
        <div className="space-y-5">
          <div className="h-96 animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/35" />
          <div className="h-80 animate-pulse rounded-[1.75rem] border border-gold/10 bg-forest-700/30" />
        </div>
      </div>
    </div>
  );
}

interface OrganizerContentProps {
  room: OrganizerRoom;
  me: ParticipantIdentity | null;
  onRoomUpdated: (room: OrganizerRoom) => void;
}

function OrganizerContent({ room, me, onRoomUpdated }: OrganizerContentProps) {
  const fixedCount = room.constraints.filter((rule) => rule.kind === "fixed").length;
  const forbiddenCount = room.constraints.length - fixedCount;
  const seated = Boolean(
    me &&
      room.participants.some(
        (person) => participantNameKey(person.name) === participantNameKey(me.name),
      ),
  );

  return (
    <div className="site-container py-9 sm:py-12 lg:py-14">
      {/* Studio heading */}
      <Reveal>
        <div className="mx-auto max-w-3xl text-center lg:mx-0 lg:max-w-2xl lg:text-left">
          <div className="inline-flex items-center gap-3">
            <span aria-hidden="true" className="hidden h-px w-8 bg-gold/55 sm:block" />
            <p className="eyebrow">Organiser studio</p>
            <Sparkles aria-hidden="true" className="size-3.5 text-gold/70 sm:hidden" />
          </div>
          <h1 className="mt-4 break-words font-serif text-[clamp(2.4rem,8vw,4.3rem)] font-medium leading-[0.97] tracking-[-0.022em] text-ivory [overflow-wrap:anywhere]">
            {room.groupName}
          </h1>
          <p className="mt-5 text-[0.98rem] leading-7 text-sage sm:text-[1.02rem]">
            {seated
              ? "Set a few pair rules, then start the draw when everything feels right. You’re in the group as a participant too — your own gift stays a secret until you open it."
              : "Set a few pair rules, then start the draw when everything feels right. Each person opens only their own gift — the complete list stays sealed, even from you."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-[0.82rem] lg:justify-start">
            <span className="inline-flex items-center gap-2 text-ivory/80">
              <Users aria-hidden="true" className="size-3.5 text-gold/70" />
              {room.participants.length} {room.participants.length === 1 ? "friend" : "friends"}
            </span>
            <span className="inline-flex items-center gap-2 text-sage">
              <ShieldCheck aria-hidden="true" className="size-3.5 text-gold/70" />
              {fixedCount} fixed · {forbiddenCount} blocked
            </span>
          </div>
        </div>
      </Reveal>

      <div className="mt-7 grid items-start gap-5 lg:mt-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-6">
        <Reveal delay={0.08}>
          <OrganizerOverview room={room} me={me} onRoomUpdated={onRoomUpdated} />
        </Reveal>

        <div className="space-y-5">
          <Reveal delay={0.14}>
            <ConstraintManager
              key={`constraints-${room.status}`}
              room={room}
              onRoomUpdated={onRoomUpdated}
            />
          </Reveal>
          <Reveal delay={0.2}>
            <DrawControls
              key={`draw-${room.status}`}
              room={room}
              me={me}
              onRoomUpdated={onRoomUpdated}
            />
          </Reveal>
        </div>
      </div>
    </div>
  );
}
