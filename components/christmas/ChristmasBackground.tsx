"use client";

import { useId } from "react";
import { cn } from "@/lib/utils/cn";

interface ChristmasBackgroundProps {
  variant?: "hero" | "page" | "soft";
  showOrnaments?: boolean;
  showPine?: boolean;
  className?: string;
}

interface Point {
  x: number;
  y: number;
}

function quadratic(start: Point, control: Point, end: Point, t: number): Point {
  const inverse = 1 - t;
  return {
    x: inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * end.x,
    y: inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * end.y,
  };
}

function Sprig({
  start,
  control,
  end,
  needles,
  length = 30,
}: {
  start: Point;
  control: Point;
  end: Point;
  needles: number;
  length?: number;
}) {
  const paths: string[] = [];
  for (let index = 1; index <= needles; index += 1) {
    const t = index / (needles + 1);
    const point = quadratic(start, control, end, t);
    const next = quadratic(start, control, end, Math.min(1, t + 0.01));
    const tangentX = next.x - point.x;
    const tangentY = next.y - point.y;
    const magnitude = Math.hypot(tangentX, tangentY) || 1;
    const nx = -tangentY / magnitude;
    const ny = tangentX / magnitude;
    const tx = tangentX / magnitude;
    const ty = tangentY / magnitude;
    const taper = 0.7 + Math.sin(Math.PI * t) * 0.5;
    const spread = 16 * (t - 0.5) * 2;
    for (const side of [-1, 1]) {
      const l = length * taper * (side === 1 ? 1 : 0.82);
      const tipX = point.x + nx * l * side + tx * (spread + l * 0.25);
      const tipY = point.y + ny * l * side + ty * (spread + l * 0.25);
      paths.push(`M${point.x.toFixed(1)} ${point.y.toFixed(1)} L${tipX.toFixed(1)} ${tipY.toFixed(1)}`);
    }
  }

  return (
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <path
        d={`M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}`}
        strokeWidth="2"
      />
      <path d={paths.join(" ")} strokeWidth="1.25" opacity="0.82" />
    </g>
  );
}

function HangingOrnament({
  variant = "gold",
  className,
  delay = "0s",
}: {
  variant?: "gold" | "red";
  className?: string;
  delay?: string;
}) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, "");
  const fill =
    variant === "gold"
      ? [
          { offset: "0%", color: "#f3dfb2" },
          { offset: "38%", color: "#d6b878" },
          { offset: "100%", color: "#8b6a37" },
        ]
      : [
          { offset: "0%", color: "#d55656" },
          { offset: "42%", color: "#a72d2d" },
          { offset: "100%", color: "#641a1a" },
        ];

  return (
    <svg
      viewBox="0 0 90 280"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
      style={{ animationDelay: delay }}
    >
      <defs>
        <radialGradient id={`ornament-${id}`} cx="35%" cy="28%" r="80%">
          {fill.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </radialGradient>
      </defs>
      <line x1="45" y1="0" x2="45" y2="145" stroke="#d6b878" strokeOpacity="0.55" strokeWidth="1.2" />
      <rect x="38" y="143" width="14" height="10" rx="2" fill="#d6b878" fillOpacity="0.85" />
      <circle cx="45" cy="166" r="6" fill="none" stroke="#d6b878" strokeWidth="2" />
      <circle cx="45" cy="202" r="34" fill={`url(#ornament-${id})`} />
      <ellipse cx="34" cy="190" rx="9" ry="15" fill="#f5ebd7" fillOpacity="0.13" transform="rotate(24 34 190)" />
      <path d="M19 219 Q45 235 71 219" fill="none" stroke="#f5ebd7" strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M45 170 V234" stroke="#d6b878" strokeOpacity="0.2" strokeWidth="2" />
      <circle cx="45" cy="239" r="4" fill="#d6b878" fillOpacity="0.8" />
    </svg>
  );
}

function PineBranches({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 460 220"
      aria-hidden="true"
      className={cn("overflow-visible", className)}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <g className="text-gold/35">
        <Sprig start={{ x: 4, y: 190 }} control={{ x: 190, y: 165 }} end={{ x: 442, y: 50 }} needles={20} length={32} />
      </g>
      <g className="text-forest-600/80">
        <Sprig start={{ x: 12, y: 208 }} control={{ x: 200, y: 198 }} end={{ x: 400, y: 110 }} needles={17} length={27} />
        <Sprig
          start={quadratic({ x: 70, y: 187 }, { x: 190, y: 165 }, { x: 310, y: 112 }, 0.32)}
          control={{ x: 130, y: 102 }}
          end={{ x: 152, y: 72 }}
          needles={8}
          length={18}
        />
        <Sprig
          start={quadratic({ x: 70, y: 187 }, { x: 190, y: 165 }, { x: 310, y: 112 }, 0.55)}
          control={{ x: 274, y: 128 }}
          end={{ x: 305, y: 135 }}
          needles={7}
          length={17}
        />
      </g>
      <g fill="#b83232">
        <circle cx="144" cy="128" r="6" />
        <circle cx="158" cy="138" r="5" />
        <circle cx="140" cy="143" r="4.5" />
        <circle cx="281" cy="98" r="5" />
        <circle cx="294" cy="105" r="4" />
      </g>
    </svg>
  );
}

export function ChristmasBackground({
  variant = "page",
  showOrnaments = true,
  showPine = true,
  className,
}: ChristmasBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      {/* Layered atmospheric light */}
      <div
        className={cn(
          "absolute inset-0",
          variant === "hero" &&
            "bg-[radial-gradient(ellipse_at_72%_34%,rgba(214,184,120,0.16),transparent_45%),radial-gradient(ellipse_at_12%_88%,rgba(184,50,50,0.12),transparent_42%),linear-gradient(180deg,#0b1f18_0%,#0d251d_48%,#0b1f18_100%)]",
          variant === "page" &&
            "bg-[radial-gradient(ellipse_at_50%_-10%,rgba(214,184,120,0.13),transparent_46%),radial-gradient(ellipse_at_95%_80%,rgba(184,50,50,0.08),transparent_36%),linear-gradient(180deg,#0b1f18_0%,#0d251d_55%,#0a1b15_100%)]",
          variant === "soft" &&
            "bg-[radial-gradient(ellipse_at_top,rgba(214,184,120,0.1),transparent_50%)]",
        )}
      />

      {variant === "hero" ? (
        <>
          {/* Fine editorial grid */}
          <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(214,184,120,0.05)_1px,transparent_1px)] bg-[size:25%_100%] lg:block" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/25 to-transparent" />

          {/* Halo behind the hero gift */}
          <div className="soft-pulse absolute right-[-6rem] top-[18%] h-[26rem] w-[26rem] rounded-full border border-gold/10 sm:right-[2%] sm:h-[34rem] sm:w-[34rem] lg:right-[5%] lg:top-[8%] lg:h-[40rem] lg:w-[40rem]" />
          <div className="absolute right-[2%] top-[24%] hidden h-[27rem] w-[27rem] rounded-full border border-gold/[0.07] sm:block lg:right-[9%] lg:top-[14%] lg:h-[32rem] lg:w-[32rem]" />
          <div className="absolute right-[8%] top-[20%] h-72 w-72 rounded-full bg-gold/[0.08] blur-[90px] sm:h-[28rem] sm:w-[28rem]" />

          {showOrnaments ? (
            <>
              <HangingOrnament
                variant="gold"
                className="ambient-float absolute -top-1 right-[5%] hidden w-14 opacity-85 md:block lg:right-[8%] lg:w-[4.5rem]"
              />
              <HangingOrnament
                variant="red"
                className="ambient-float absolute -top-2 right-[17%] hidden w-10 opacity-70 lg:block"
                delay="-3s"
              />
              <HangingOrnament
                variant="red"
                className="ambient-float absolute -top-2 left-[4%] hidden w-10 opacity-55 xl:block"
                delay="-1.8s"
              />
            </>
          ) : null}
        </>
      ) : null}

      {variant === "page" ? (
        <>
          <div className="absolute -right-32 top-16 h-96 w-96 rounded-full bg-gold/[0.055] blur-[100px]" />
          <div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-crimson/[0.06] blur-[110px]" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/25 to-transparent" />
        </>
      ) : null}

      {showOrnaments && variant !== "hero" ? (
        <>
          <HangingOrnament
            variant="gold"
            className="ambient-float absolute -top-1 right-[4%] hidden w-11 opacity-55 lg:block"
          />
          <HangingOrnament
            variant="red"
            className="ambient-float absolute -top-2 right-[11%] hidden w-8 opacity-40 xl:block"
            delay="-2.6s"
          />
        </>
      ) : null}

      {showPine ? (
        <>
          <PineBranches className="absolute -bottom-3 -left-16 w-[19rem] opacity-80 sm:w-[24rem] lg:w-[28rem]" />
          <PineBranches
            className="absolute -bottom-3 -right-16 hidden w-[22rem] opacity-60 sm:block lg:w-[27rem]"
            flip
          />
        </>
      ) : null}
    </div>
  );
}

export { HangingOrnament, PineBranches };
