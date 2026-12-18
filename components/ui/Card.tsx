import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "default" | "deep" | "highlight";
}

export function Card({ className, tone = "default", ...props }: CardProps) {
  return (
    <div
      className={cn(
        "relative rounded-[1.75rem] border backdrop-blur-sm",
        tone === "default" &&
          "border-gold/15 bg-gradient-to-b from-forest-700/75 to-forest-800/85 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]",
        tone === "deep" &&
          "border-gold/10 bg-forest-950/55 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]",
        tone === "highlight" &&
          "border-gold/30 bg-gradient-to-b from-forest-700/90 via-forest-700/70 to-forest-800/90 shadow-[0_34px_90px_-36px_rgba(214,184,120,0.25)]",
        className,
      )}
      {...props}
    />
  );
}
