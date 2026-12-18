"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Gift,
  LoaderCircle,
  Sparkles,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Snowfall } from "@/components/christmas/Snowfall";
import { Button } from "@/components/ui/Button";
import { assignmentService } from "@/lib/services/assignment-service";
import { getServiceErrorMessage } from "@/lib/types";

type RevealPhase = "closed" | "opening" | "revealed" | "error";

interface GiftRevealProps {
  groupName: string;
  alreadyOpened: boolean;
  onClose: () => void;
  onRevealed?: () => void;
}

interface ConfettiPiece {
  dx: number;
  dy: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  rotation: number;
  round: boolean;
}

const CONFETTI_COLORS = ["#D6B878", "#F5EBD7", "#B83232", "#EAD4A4", "#A9B9A9"];

function makeConfetti(): ConfettiPiece[] {
  let seed = 20261225;
  const random = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  return Array.from({ length: 34 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 34 + (random() - 0.5) * 0.35;
    const distance = 170 + random() * 270;
    const round = random() > 0.55;
    return {
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance * 0.78 - 40,
      size: round ? 5 + random() * 5 : 5 + random() * 5,
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length] as string,
      delay: 0.12 + random() * 0.24,
      duration: 1.5 + random() * 1.1,
      rotation: (random() - 0.5) * 540,
      round,
    };
  });
}

const CONFETTI = makeConfetti();

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function GiftBodyLayer({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 400 430" aria-hidden="true" className="h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`reveal-body-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#cf4242" />
          <stop offset="46%" stopColor="#aa2d2d" />
          <stop offset="100%" stopColor="#681919" />
        </linearGradient>
        <linearGradient id={`reveal-ribbon-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a27e43" />
          <stop offset="28%" stopColor="#e8cf9c" />
          <stop offset="52%" stopColor="#d6b878" />
          <stop offset="78%" stopColor="#f4e2bd" />
          <stop offset="100%" stopColor="#a27e43" />
        </linearGradient>
        <linearGradient id={`reveal-sheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5ebd7" stopOpacity="0.22" />
          <stop offset="38%" stopColor="#f5ebd7" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.3" />
        </linearGradient>
        <pattern
          id={`reveal-pattern-${uid}`}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V40" stroke="#f5ebd7" strokeOpacity="0.1" strokeWidth="1" />
          <path d="M20 14l2 4.2 4.6.7-3.3 3.2.8 4.6-4.1-2.1-4.1 2.1.8-4.6-3.3-3.2 4.6-.7z" fill="#d6b878" fillOpacity="0.17" />
        </pattern>
        <filter id={`reveal-blur-${uid}`} x="-40%" y="-140%" width="180%" height="380%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id={`reveal-shadow-${uid}`} x="-25%" y="-20%" width="150%" height="160%">
          <feDropShadow dx="0" dy="18" stdDeviation="15" floodColor="#020a07" floodOpacity="0.6" />
        </filter>
      </defs>

      <ellipse cx="200" cy="408" rx="152" ry="20" fill="#020a07" opacity="0.65" filter={`url(#reveal-blur-${uid})`} />
      <ellipse cx="200" cy="401" rx="108" ry="7" fill="#d6b878" opacity="0.12" />

      <g filter={`url(#reveal-shadow-${uid})`}>
        {/* Open rim of the box */}
        <rect x="88" y="183" width="224" height="32" rx="14" fill="#2d0d0d" />
        <rect x="88" y="183" width="224" height="32" rx="14" fill="none" stroke="#862929" strokeOpacity="0.85" strokeWidth="1.2" />
        <ellipse cx="200" cy="193" rx="91" ry="9" fill="#160606" opacity="0.7" />
        <ellipse cx="200" cy="193" rx="91" ry="9" fill="none" stroke="#d6b878" strokeOpacity="0.14" />

        {/* Body */}
        <rect x="78" y="202" width="244" height="190" rx="15" fill={`url(#reveal-body-${uid})`} />
        <rect x="78" y="202" width="244" height="190" rx="15" fill={`url(#reveal-pattern-${uid})`} />
        <rect x="78" y="202" width="244" height="190" rx="15" fill={`url(#reveal-sheen-${uid})`} />
        <rect x="174" y="202" width="52" height="190" fill={`url(#reveal-ribbon-${uid})`} />
        <path d="M185 202V392M215 202V392" stroke="#6f5126" strokeOpacity="0.32" strokeWidth="1" />
        <path d="M200 204V390" stroke="#f5ebd7" strokeOpacity="0.3" strokeWidth="1.4" />
        <rect x="78" y="372" width="244" height="5" fill="#d6b878" opacity="0.35" />
        <rect x="78" y="377" width="244" height="2" fill="#3e1111" opacity="0.4" />
      </g>
    </svg>
  );
}

function GiftLidLayer({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 400 430" aria-hidden="true" className="h-full w-full overflow-visible">
      <defs>
        <linearGradient id={`reveal-lid-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d34b4b" />
          <stop offset="55%" stopColor="#b43232" />
          <stop offset="100%" stopColor="#862121" />
        </linearGradient>
        <linearGradient id={`reveal-lid-ribbon-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a27e43" />
          <stop offset="28%" stopColor="#e8cf9c" />
          <stop offset="52%" stopColor="#d6b878" />
          <stop offset="78%" stopColor="#f4e2bd" />
          <stop offset="100%" stopColor="#a27e43" />
        </linearGradient>
        <radialGradient id={`reveal-bow-${uid}`} cx="35%" cy="25%" r="90%">
          <stop offset="0%" stopColor="#f5e3ba" />
          <stop offset="45%" stopColor="#d6b878" />
          <stop offset="100%" stopColor="#96733a" />
        </radialGradient>
        <linearGradient id={`reveal-lid-sheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5ebd7" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#f5ebd7" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
        </linearGradient>
        <pattern
          id={`reveal-lid-pattern-${uid}`}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V40" stroke="#f5ebd7" strokeOpacity="0.1" strokeWidth="1" />
          <path d="M20 14l2 4.2 4.6.7-3.3 3.2.8 4.6-4.1-2.1-4.1 2.1.8-4.6-3.3-3.2 4.6-.7z" fill="#d6b878" fillOpacity="0.17" />
        </pattern>
        <filter id={`reveal-lid-shadow-${uid}`} x="-20%" y="-50%" width="140%" height="210%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#020a07" floodOpacity="0.5" />
        </filter>
      </defs>

      <g filter={`url(#reveal-lid-shadow-${uid})`}>
        {/* Ribbon tails behind the lid */}
        <path
          d="M192 160C178 180 163 195 144 212"
          fill="none"
          stroke={`url(#reveal-lid-ribbon-${uid})`}
          strokeWidth="13"
          strokeLinecap="round"
        />
        <path
          d="M208 160C222 180 237 195 256 212"
          fill="none"
          stroke={`url(#reveal-lid-ribbon-${uid})`}
          strokeWidth="13"
          strokeLinecap="round"
        />

        {/* Lid */}
        <rect x="60" y="154" width="280" height="68" rx="15" fill={`url(#reveal-lid-${uid})`} />
        <rect x="60" y="154" width="280" height="68" rx="15" fill={`url(#reveal-lid-pattern-${uid})`} />
        <rect x="60" y="154" width="280" height="68" rx="15" fill={`url(#reveal-lid-sheen-${uid})`} />
        <path d="M82 157H318" stroke="#f5ebd7" strokeOpacity="0.34" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="60" y="208" width="280" height="12" rx="6" fill="#5e1717" opacity="0.32" />
        <rect x="60" y="212" width="280" height="3.5" fill="#d6b878" opacity="0.55" />
        <rect x="174" y="154" width="52" height="68" fill={`url(#reveal-lid-ribbon-${uid})`} />
        <path d="M185 154V222M215 154V222" stroke="#6f5126" strokeOpacity="0.32" strokeWidth="1" />
        <path d="M200 156V220" stroke="#f5ebd7" strokeOpacity="0.3" strokeWidth="1.4" />
      </g>

      {/* Bow */}
      <g>
        <path
          d="M196 154C166 98 112 90 104 128C97 164 152 170 196 154Z"
          fill={`url(#reveal-bow-${uid})`}
          stroke="#f2dfb7"
          strokeOpacity="0.45"
          strokeWidth="1.3"
        />
        <path
          d="M190 149C165 114 128 105 118 129C112 147 150 150 190 149Z"
          fill="#7f5d2d"
          fillOpacity="0.42"
        />
        <path
          d="M204 154C234 98 288 90 296 128C303 164 248 170 204 154Z"
          fill={`url(#reveal-bow-${uid})`}
          stroke="#f2dfb7"
          strokeOpacity="0.45"
          strokeWidth="1.3"
        />
        <path
          d="M210 149C235 114 272 105 282 129C288 147 250 150 210 149Z"
          fill="#7f5d2d"
          fillOpacity="0.42"
        />
        <ellipse cx="200" cy="155" rx="15" ry="12.5" fill={`url(#reveal-bow-${uid})`} stroke="#f2dfb7" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M194 150c4-2.6 9-2.6 12 0" fill="none" stroke="#f2dfb7" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const focusableSelector =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function GiftReveal({
  groupName,
  alreadyOpened,
  onClose,
  onRevealed,
}: GiftRevealProps) {
  const [initiallyOpened] = useState(alreadyOpened);
  const [phase, setPhase] = useState<RevealPhase>(initiallyOpened ? "revealed" : "closed");
  const [recipientName, setRecipientName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(phase);
  const onCloseRef = useRef(onClose);
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  const fetchAssignment = useCallback(() => assignmentService.getMyAssignment(), []);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Static open state on return visits: fetch the name, but never replay the opening.
  useEffect(() => {
    if (!initiallyOpened) return;
    let cancelled = false;

    const load = async () => {
      try {
        const assignment = await fetchAssignment();
        if (cancelled) return;
        setRecipientName(assignment.recipientName);
        setPhase("revealed");
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(getServiceErrorMessage(loadError));
        setPhase("error");
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [fetchAssignment, initiallyOpened]);

  // Scroll lock, initial focus, focus trap, and Escape handling for the dialog.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    if (initiallyOpened) {
      root.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (phaseRef.current !== "opening") {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(root.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.offsetParent !== null,
      );
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = focusable[0] as HTMLElement;
      const last = focusable[focusable.length - 1] as HTMLElement;
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [initiallyOpened]);

  const handleClose = () => {
    if (phaseRef.current === "opening") return;
    onClose();
  };

  const handleUnwrap = async () => {
    if (phase === "opening" || phase === "revealed") return;
    setError(null);
    setPhase("opening");

    try {
      const [assignment] = await Promise.all([
        assignmentService.getMyAssignment(),
        wait(reduceMotion ? 500 : 1650),
      ]);
      setRecipientName(assignment.recipientName);
      // Presentation state only; a failure here never hides the revealed name.
      void assignmentService.markGiftOpened().catch(() => undefined);
      setPhase("revealed");
      onRevealed?.();
    } catch (unwrapError) {
      setError(getServiceErrorMessage(unwrapError));
      setPhase("error");
    }
  };

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    setError(null);
    try {
      const assignment = await fetchAssignment();
      setRecipientName(assignment.recipientName);
      void assignmentService.markGiftOpened().catch(() => undefined);
      setPhase("revealed");
      onRevealed?.();
    } catch (retryError) {
      setError(getServiceErrorMessage(retryError));
    } finally {
      setRetrying(false);
    }
  };

  const isOpening = phase === "opening";
  const showGiftStage = phase === "closed" || phase === "opening";
  const showCard = phase === "revealed";

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-reveal-title"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="fixed inset-0 z-[110] overflow-y-auto overflow-x-hidden bg-forest-950 text-ivory"
    >
      {/* Cinematic atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_36%,rgba(214,184,120,0.17),transparent_45%),radial-gradient(ellipse_at_50%_105%,rgba(184,50,50,0.18),transparent_44%),linear-gradient(180deg,#06140f_0%,#0b1f18_45%,#07150f_100%)]"
      />
      <div
        aria-hidden="true"
        className="soft-pulse pointer-events-none fixed left-1/2 top-[38%] h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/10 sm:h-[38rem] sm:w-[38rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-[38%] h-[24rem] w-[24rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/[0.06] sm:h-[32rem] sm:w-[32rem]"
      />
      <Snowfall layer="fixed" count={38} seed={20261225} className="z-[1]" />

      {/* Minimal top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full border border-gold/35 font-serif text-[0.82rem] font-semibold italic text-gold">
              CF
            </span>
            <span className="font-serif text-[1.02rem] tracking-wide text-ivory/85">
              Christmas Friend <span className="text-gold/80">2026</span>
            </span>
          </div>
          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-gold/25 sm:block"
          />
          <span className="hidden max-w-[15rem] truncate font-serif text-[0.95rem] italic text-gold-bright/80 sm:block">
            {groupName}
          </span>
        </div>
        <button
          type="button"
          onClick={handleClose}
          disabled={isOpening}
          aria-label="Close gift reveal"
          className="pointer-events-auto grid size-11 place-items-center rounded-full border border-gold/20 bg-forest-800/60 text-ivory/85 backdrop-blur-md transition hover:border-gold/45 hover:bg-forest-700 hover:text-ivory disabled:pointer-events-none disabled:opacity-30"
        >
          <X aria-hidden="true" className="size-[1.15rem]" />
        </button>
      </div>

      <div className="relative z-10 flex min-h-[100svh] w-full flex-col items-center justify-center px-5 pb-10 pt-24 sm:px-8 sm:pb-14 sm:pt-28">
        {/* Wrapped gift stage */}
        {showGiftStage ? (
          <div className="flex w-full max-w-xl flex-col items-center text-center">
            <div className="relative flex h-[19rem] w-full items-center justify-center sm:h-[23rem]">
              {/* Golden burst */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(234,212,164,0.75)_0%,rgba(214,184,120,0.26)_36%,transparent_70%)] blur-2xl sm:h-72 sm:w-72"
                initial={false}
                animate={
                  phase === "opening"
                    ? { opacity: [0.2, 0.9, 0], scale: [0.5, 1.5, 2.4] }
                    : reduceMotion
                      ? { opacity: 0.32, scale: 1 }
                      : { opacity: [0.26, 0.48, 0.26], scale: [0.92, 1.08, 0.92] }
                }
                transition={
                  phase === "opening"
                    ? { duration: 1.45, times: [0, 0.36, 1], ease: "easeOut" }
                    : { duration: 4.8, repeat: Infinity, ease: "easeInOut" }
                }
              />

              {/* Fixed twinkles around the stage */}
              <Sparkles
                aria-hidden="true"
                className="absolute left-[10%] top-[20%] size-4 text-gold/60 sm:left-[15%]"
              />
              <Sparkles
                aria-hidden="true"
                className="absolute right-[8%] top-[34%] size-5 text-gold/45 sm:right-[14%]"
              />
              <span aria-hidden="true" className="absolute bottom-[20%] left-[17%] size-1.5 rounded-full bg-gold/60" />
              <span aria-hidden="true" className="absolute right-[20%] top-[14%] size-2 rounded-full bg-ivory/35" />

              <motion.div
                className="relative h-[280px] w-[min(72vw,310px)] sm:h-[330px] sm:w-[350px]"
                initial={false}
                animate={
                  phase === "opening"
                    ? {
                        rotate: [0, -2.2, 2.2, -1.4, 1.4, -0.6, 0],
                        scale: [1, 1.02, 1.034, 1.024, 1.03, 1.018, 1.022],
                        y: 0,
                        opacity: 1,
                      }
                    : reduceMotion
                      ? { y: 0, rotate: 0, scale: 1, opacity: 1 }
                      : {
                          y: [0, -7, 0],
                          rotate: 0,
                          scale: 1,
                          opacity: 1,
                        }
                }
                transition={
                  phase === "opening"
                    ? { duration: 0.85, ease: "easeInOut" }
                    : { duration: 4.8, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <div className="absolute inset-0">
                  <GiftBodyLayer uid={uid} />
                </div>
                <motion.div
                  className="absolute inset-0 z-10"
                  style={{ transformOrigin: "50% 42%" }}
                  initial={false}
                  animate={
                    phase === "opening"
                      ? { y: -205, x: 30, rotate: 19, opacity: 0 }
                      : { y: 0, x: 0, rotate: 0, opacity: 1 }
                  }
                  transition={
                    phase === "opening"
                      ? { duration: 0.95, delay: 0.12, ease: [0.22, 1, 0.36, 1] }
                      : { duration: 0.25 }
                  }
                >
                  <GiftLidLayer uid={uid} />
                </motion.div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 max-w-lg sm:mt-4"
            >
              <p className="eyebrow">Your gift</p>
              <h2
                id="gift-reveal-title"
                className="mt-3 font-serif text-[2.35rem] font-medium leading-[1.02] tracking-[-0.015em] sm:text-[3.1rem]"
              >
                Ready to <span className="italic text-gold-bright">open it?</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-[0.93rem] leading-6 text-sage">
                Tap below to see who your Christmas Friend is.
              </p>
            </motion.div>

            <div className="mt-7 flex min-h-14 items-center justify-center sm:mt-8">
              {phase === "closed" ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Button size="lg" variant="gold" onClick={handleUnwrap} autoFocus>
                    <Gift aria-hidden="true" className="size-[1.1rem]" />
                    Open Gift
                  </Button>
                </motion.div>
              ) : (
                <p role="status" className="flex items-center gap-2.5 text-sm text-sage">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                  Opening…
                </p>
              )}
            </div>

            <p className="mt-7 text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-sage/55">
              {groupName}
            </p>
          </div>
        ) : null}

        {/* Revealed card */}
        {showCard ? (
          <div className="relative flex w-full max-w-2xl flex-col items-center text-center">
            {!reduceMotion && recipientName ? (
              <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[42%] z-20 h-0 w-0">
                {CONFETTI.map((piece, index) => (
                  <motion.span
                    key={index}
                    className="absolute left-0 top-0 block"
                    style={
                      {
                        width: `${piece.size}px`,
                        height: `${piece.round ? piece.size : piece.size * 1.9}px`,
                        backgroundColor: piece.color,
                        borderRadius: piece.round ? "9999px" : "2px",
                      } satisfies CSSProperties
                    }
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0, rotate: 0 }}
                    animate={{
                      x: piece.dx,
                      y: [0, piece.dy * 0.55, piece.dy + 90],
                      opacity: [0, 1, 0],
                      scale: [0, 1, 0.72],
                      rotate: piece.rotation,
                    }}
                    transition={{
                      duration: piece.duration,
                      delay: piece.delay,
                      times: [0, 0.24, 1],
                      ease: "easeOut",
                    }}
                  />
                ))}
              </div>
            ) : null}

            <motion.div
              initial={{ opacity: 0, y: 46, scale: 0.93 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-[2.75rem] bg-[radial-gradient(ellipse_at_center,rgba(214,184,120,0.18),transparent_68%)] blur-2xl sm:-inset-8"
              />
              <div className="relative overflow-hidden rounded-[2.1rem] border border-gold/35 bg-gradient-to-b from-forest-700/95 via-forest-800/95 to-forest-900/95 px-5 pb-10 pt-10 shadow-[0_44px_120px_-34px_rgba(0,0,0,0.95),0_0_80px_-40px_rgba(214,184,120,0.45)] sm:rounded-[2.5rem] sm:px-12 sm:pb-14 sm:pt-12">
                <div aria-hidden="true" className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" />
                <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(214,184,120,0.1),transparent_46%)]" />
                <span aria-hidden="true" className="absolute left-4 top-4 size-6 rounded-tl-xl border-l border-t border-gold/35 sm:left-5 sm:top-5 sm:size-7" />
                <span aria-hidden="true" className="absolute right-4 top-4 size-6 rounded-tr-xl border-r border-t border-gold/35 sm:right-5 sm:top-5 sm:size-7" />
                <span aria-hidden="true" className="absolute bottom-4 left-4 size-6 rounded-bl-xl border-b border-l border-gold/35 sm:bottom-5 sm:left-5 sm:size-7" />
                <span aria-hidden="true" className="absolute bottom-4 right-4 size-6 rounded-br-xl border-b border-r border-gold/35 sm:bottom-5 sm:right-5 sm:size-7" />

                <div className="relative">
                  <div className="mx-auto grid size-13 place-items-center rounded-full border border-gold/30 bg-gold/10 p-3 text-gold">
                    <Gift aria-hidden="true" className="size-6" />
                  </div>
                  <p className="eyebrow mt-5">Your Christmas Friend</p>
                  <h2
                    id="gift-reveal-title"
                    className="mx-auto mt-3 max-w-lg font-serif text-[2.15rem] font-medium leading-[1.05] tracking-[-0.01em] text-ivory sm:text-[2.9rem]"
                  >
                    Your Christmas Friend is…
                  </h2>

                  <div aria-hidden="true" className="mx-auto my-5 flex max-w-[17rem] items-center gap-3 sm:my-6">
                    <span className="fine-rule flex-1" />
                    <Sparkles className="size-4 shrink-0 text-gold" />
                    <span className="fine-rule flex-1" />
                  </div>

                  <div role="status" aria-live="polite" className="min-h-[4.6rem] sm:min-h-[6.4rem]">
                    {recipientName ? (
                      <motion.p
                        initial={{ opacity: 0, y: 12, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.65, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="mx-auto max-w-full break-words font-serif text-[clamp(2.55rem,10.5vw,5.25rem)] font-semibold italic leading-[0.98] tracking-[-0.02em] text-gold-bright [overflow-wrap:anywhere] [text-shadow:0_10px_40px_rgba(214,184,120,0.18)]"
                      >
                        {recipientName}
                      </motion.p>
                    ) : (
                      <p className="flex items-center justify-center gap-2.5 py-4 text-sm text-sage">
                        <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-gold" />
                        Loading…
                      </p>
                    )}
                  </div>

                  <p className="mx-auto mt-5 max-w-sm text-[0.86rem] leading-6 text-sage sm:text-[0.93rem]">
                    Keep it a secret until the gift is given.
                  </p>

                  <p className="mt-5 text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-sage/55">
                    {groupName}
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7"
            >
              <Button variant="outline" size="md" onClick={handleClose} autoFocus={Boolean(recipientName)}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back
              </Button>
            </motion.div>
          </div>
        ) : null}

        {/* Error state */}
        {phase === "error" && !showCard ? (
          <div className="flex w-full max-w-md flex-col items-center text-center">
            <div className="grid size-16 place-items-center rounded-full border border-crimson/45 bg-crimson/15 text-[#f3b4b4]">
              <AlertCircle aria-hidden="true" className="size-7" />
            </div>
            <p className="eyebrow mt-6">Something went wrong</p>
            <h2
              id="gift-reveal-title"
              className="mt-3 font-serif text-[2.4rem] font-medium leading-[1.02] sm:text-5xl"
            >
              Couldn’t open <span className="italic text-gold-bright">your gift.</span>
            </h2>
            <p role="alert" className="mt-4 max-w-sm text-[0.93rem] leading-6 text-sage">
              {error ?? "We couldn’t open your gift just now. Please try again."}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button variant="gold" size="md" loading={retrying} loadingLabel="Trying again…" onClick={handleRetry} autoFocus>
                Try Again
              </Button>
              <Button variant="ghost" size="md" onClick={handleClose}>
                Back
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}
