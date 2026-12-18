"use client";

import { useId } from "react";
import { cn } from "@/lib/utils/cn";

interface GiftIllustrationProps {
  className?: string;
}

/** An editorial, layered gift illustration built entirely from SVG. */
export function GiftIllustration({ className }: GiftIllustrationProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <svg
      viewBox="0 0 480 540"
      role="img"
      aria-label="An elegantly wrapped deep red Christmas gift with a hand-tied gold ribbon"
      className={cn("h-auto w-full overflow-visible", className)}
    >
      <defs>
        <linearGradient id={`body-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c33a3a" />
          <stop offset="42%" stopColor="#a82b2b" />
          <stop offset="100%" stopColor="#6f1b1b" />
        </linearGradient>
        <linearGradient id={`lid-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d24a4a" />
          <stop offset="55%" stopColor="#b33131" />
          <stop offset="100%" stopColor="#892222" />
        </linearGradient>
        <linearGradient id={`ribbon-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a27e43" />
          <stop offset="28%" stopColor="#e5ca94" />
          <stop offset="52%" stopColor="#d6b878" />
          <stop offset="78%" stopColor="#f2dfb7" />
          <stop offset="100%" stopColor="#a27e43" />
        </linearGradient>
        <linearGradient id={`sheen-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5ebd7" stopOpacity="0.22" />
          <stop offset="35%" stopColor="#f5ebd7" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.26" />
        </linearGradient>
        <radialGradient id={`bow-${id}`} cx="35%" cy="25%" r="90%">
          <stop offset="0%" stopColor="#f5e3ba" />
          <stop offset="45%" stopColor="#d6b878" />
          <stop offset="100%" stopColor="#96733a" />
        </radialGradient>
        <pattern
          id={`pattern-${id}`}
          width="42"
          height="42"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0V42" stroke="#f5ebd7" strokeOpacity="0.095" strokeWidth="1" />
          <path d="M21 15l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.2-4.3 2.2.8-4.8-3.5-3.4 4.8-.7z" fill="#d6b878" fillOpacity="0.16" />
        </pattern>
        <filter id={`blur-${id}`} x="-40%" y="-100%" width="180%" height="300%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id={`shadow-${id}`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="20" stdDeviation="16" floodColor="#020a07" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Floating dust and sparkles */}
      <g fill="#d6b878">
        <circle cx="48" cy="182" r="2.4" opacity="0.5" />
        <circle cx="430" cy="224" r="2" opacity="0.45" />
        <circle cx="404" cy="112" r="1.6" opacity="0.55" />
        <circle cx="73" cy="342" r="1.8" opacity="0.35" />
        <path d="M422 158l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" opacity="0.62" />
        <path d="M53 264l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4z" opacity="0.45" />
      </g>
      <path
        d="M372 56l3.6 8.4 8.4 3.6-8.4 3.6-3.6 8.4-3.6-8.4-8.4-3.6 8.4-3.6z"
        fill="#f5ebd7"
        opacity="0.3"
      />

      {/* Ground shadow */}
      <ellipse cx="240" cy="488" rx="172" ry="22" fill="#020a07" opacity="0.6" filter={`url(#blur-${id})`} />
      <ellipse cx="240" cy="480" rx="128" ry="8" fill="#d6b878" opacity="0.09" />

      <g filter={`url(#shadow-${id})`}>
        {/* Inner rim, visible when the lid lifts in the reveal */}
        <rect x="102" y="220" width="276" height="32" rx="14" fill="#321010" />
        <rect x="102" y="220" width="276" height="32" rx="14" fill="none" stroke="#7d2525" strokeOpacity="0.8" />

        {/* Gift body */}
        <rect x="92" y="240" width="296" height="228" rx="18" fill={`url(#body-${id})`} />
        <rect x="92" y="240" width="296" height="228" rx="18" fill={`url(#pattern-${id})`} />
        <rect x="92" y="240" width="296" height="228" rx="18" fill={`url(#sheen-${id})`} />
        <path d="M110 242H370" stroke="#f5ebd7" strokeOpacity="0.18" strokeWidth="1.2" />

        {/* Ribbon on body */}
        <rect x="207" y="240" width="66" height="228" fill={`url(#ribbon-${id})`} />
        <path d="M220 240V468M260 240V468" stroke="#6f5126" strokeOpacity="0.32" strokeWidth="1" />
        <path d="M238 242V466" stroke="#f5ebd7" strokeOpacity="0.28" strokeWidth="1.4" />
        <rect x="92" y="436" width="296" height="5" fill="#d6b878" opacity="0.35" />
        <rect x="92" y="441" width="296" height="2" fill="#3e1111" opacity="0.35" />

        {/* Lid */}
        <rect x="74" y="194" width="332" height="76" rx="17" fill={`url(#lid-${id})`} />
        <rect x="74" y="194" width="332" height="76" rx="17" fill={`url(#pattern-${id})`} />
        <rect x="74" y="194" width="332" height="76" rx="17" fill={`url(#sheen-${id})`} />
        <path d="M96 197H384" stroke="#f5ebd7" strokeOpacity="0.32" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="74" y="255" width="332" height="15" rx="7" fill="#5e1717" opacity="0.32" />
        <rect x="74" y="260" width="332" height="3.5" fill="#d6b878" opacity="0.52" />
        <rect x="207" y="194" width="66" height="76" fill={`url(#ribbon-${id})`} />
        <path d="M220 194V270M260 194V270" stroke="#6f5126" strokeOpacity="0.32" strokeWidth="1" />
        <path d="M238 196V268" stroke="#f5ebd7" strokeOpacity="0.28" strokeWidth="1.4" />
      </g>

      {/* Hand-tied bow */}
      <g>
        <path
          d="M236 186C206 158 177 154 171 166"
          fill="none"
          stroke={`url(#ribbon-${id})`}
          strokeWidth="15"
          strokeLinecap="round"
        />
        <path
          d="M244 186C274 158 303 154 309 166"
          fill="none"
          stroke={`url(#ribbon-${id})`}
          strokeWidth="15"
          strokeLinecap="round"
        />
        <path
          d="M240 184C198 116 128 106 120 150C113 188 176 197 240 184Z"
          fill={`url(#bow-${id})`}
          stroke="#f2dfb7"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <path
          d="M233 178C199 137 151 128 142 151C136 169 178 178 233 178Z"
          fill="#7f5d2d"
          fillOpacity="0.42"
        />
        <path
          d="M240 184C282 116 352 106 360 150C367 188 304 197 240 184Z"
          fill={`url(#bow-${id})`}
          stroke="#f2dfb7"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <path
          d="M247 178C281 137 329 128 338 151C344 169 302 178 247 178Z"
          fill="#7f5d2d"
          fillOpacity="0.42"
        />
        <path
          d="M233 188C219 207 210 225 191 244"
          fill="none"
          stroke={`url(#ribbon-${id})`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M247 188C261 207 270 225 289 244"
          fill="none"
          stroke={`url(#ribbon-${id})`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <ellipse cx="240" cy="185" rx="17" ry="14" fill={`url(#bow-${id})`} stroke="#f2dfb7" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M233 180c5-3 11-3 15 0" fill="none" stroke="#f2dfb7" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* Sprig of holly tucked behind the knot */}
      <g transform="translate(268 160) rotate(-16)">
        <path d="M0 0C20-28 49-34 68-24C46-11 24-2 0 0Z" fill="#17382b" stroke="#2e614c" strokeWidth="1" />
        <path d="M3-1C25-17 43-21 59-21" fill="none" stroke="#3e7059" strokeWidth="1.2" opacity="0.7" />
        <path d="M2 1C26 15 40 34 38 52C20 38 8 20 2 1Z" fill="#102b21" stroke="#2e614c" strokeWidth="1" />
        <path d="M6 5C21 20 29 32 34 44" fill="none" stroke="#3e7059" strokeWidth="1.1" opacity="0.65" />
        <circle cx="8" cy="0" r="5.5" fill="#b83232" />
        <circle cx="17" cy="8" r="4.8" fill="#c84646" />
        <circle cx="3" cy="11" r="4.2" fill="#8e2525" />
      </g>
    </svg>
  );
}
