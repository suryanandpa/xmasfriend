import type { CSSProperties } from "react";
import { cn } from "@/lib/utils/cn";

interface SnowfallProps {
  count?: number;
  seed?: number;
  className?: string;
  layer?: "absolute" | "fixed";
}

function mulberry32(seed: number) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result;
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic, transform-only CSS snow. No animation loop, canvas, or
 * JavaScript runs after render, and reduced-motion users see no snowfall.
 */
export function Snowfall({ count = 28, seed = 1225, className, layer = "absolute" }: SnowfallProps) {
  const random = mulberry32(seed);
  const flakes = Array.from({ length: count }, (_, index) => {
    const size = 1.4 + random() * 3.4;
    const duration = 12 + random() * 16;
    const star = index % 6 === 0;
    const style = {
      "--snow-left": `${-3 + random() * 106}%`,
      "--snow-size": `${star ? size + 2.2 : size}px`,
      "--snow-opacity": `${0.28 + random() * 0.48}`,
      "--snow-blur": `${random() > 0.72 ? 1.3 : 0}px`,
      "--snow-duration": `${duration}s`,
      "--snow-delay": `${-duration * random()}s`,
      "--snow-drift": `${-55 + random() * 110}px`,
      "--snow-turn": `${-180 + random() * 360}deg`,
    } as CSSProperties;

    return (
      <span
        key={index}
        className={cn("snowflake", star && "snowflake--star")}
        style={style}
      />
    );
  });

  return (
    <div
      aria-hidden="true"
      className={cn(
        "snowfall",
        layer === "fixed" ? "fixed inset-0" : "absolute inset-0",
        className,
      )}
    >
      {flakes}
    </div>
  );
}
