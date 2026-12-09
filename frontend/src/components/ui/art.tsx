"use client";

import { useId } from "react";
import { hashString } from "@/lib/utils";

/**
 * Original abstract artwork drawn with SVG. No photos, no third-party assets: every election gets its own
 * variation derived from its id, so cards are recognisable without any image upload.
 */

const PALETTES: [string, string][] = [
  ["#10B981", "#06B6D4"],
  ["#14B8A6", "#10B981"],
  ["#06B6D4", "#10B981"],
  ["#34D399", "#0891B2"],
];

export function ElectionArt({ seed, className }: { seed: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const h = hashString(seed);
  const [from, to] = PALETTES[h % PALETTES.length];
  const rot = (h >> 3) % 60;
  const ring = 18 + ((h >> 5) % 14);
  const cx = 30 + ((h >> 7) % 40);
  const cy = 25 + ((h >> 9) % 50);

  return (
    <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} stopOpacity="0.55" />
          <stop offset="1" stopColor={to} stopOpacity="0.12" />
        </linearGradient>
        <radialGradient id={`r-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={to} stopOpacity="0.55" />
          <stop offset="1" stopColor={to} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="160" height="100" fill={`url(#g-${uid})`} />
      <circle cx={cx + 70} cy={cy - 10} r="46" fill={`url(#r-${uid})`} />
      <g transform={`rotate(${rot} ${cx + 40} ${cy})`} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1">
        <circle cx={cx + 40} cy={cy} r={ring} />
        <circle cx={cx + 40} cy={cy} r={ring + 12} strokeOpacity="0.12" />
        <circle cx={cx + 40} cy={cy} r={ring + 26} strokeOpacity="0.07" />
        <path d={`M${cx + 40} ${cy - ring} L${cx + 40 + ring * 0.87} ${cy + ring / 2} L${cx + 40 - ring * 0.87} ${cy + ring / 2} Z`} strokeOpacity="0.3" />
      </g>
      <g stroke="#fff" strokeOpacity="0.06">
        {[20, 40, 60, 80].map((y) => (
          <line key={y} x1="0" y1={y} x2="160" y2={y} />
        ))}
      </g>
    </svg>
  );
}

/** Empty ballot box with a ballot dropping in. Used on the "no active elections" state. */
export function BallotBoxArt({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 200 160" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`box-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10B981" stopOpacity="0.35" />
          <stop offset="1" stopColor="#06B6D4" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="146" rx="62" ry="8" fill="#10B981" opacity="0.12" />
      <rect x="45" y="62" width="110" height="78" rx="12" fill={`url(#box-${uid})`} stroke="#34D399" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="72" y="62" width="56" height="8" rx="4" fill="#08090A" stroke="#34D399" strokeOpacity="0.6" />
      <g>
        <rect x="80" y="14" width="40" height="52" rx="5" fill="#fff" fillOpacity="0.9" transform="rotate(-6 100 40)" />
        <path d="M88 30l5 5 10-11" stroke="#059669" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-6 100 40)" />
        <line x1="88" y1="46" x2="112" y2="46" stroke="#a1a1aa" strokeWidth="2" strokeLinecap="round" transform="rotate(-6 100 40)" />
        <line x1="88" y1="53" x2="106" y2="53" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" transform="rotate(-6 100 40)" />
      </g>
      <path d="M100 98l9 5v10l-9 5-9-5v-10z" stroke="#34D399" strokeOpacity="0.7" strokeWidth="1.5" fill="#10B981" fillOpacity="0.1" />
    </svg>
  );
}

/** Large decorative hex-cube for the security card. */
export function HexCubeArt({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 160 160" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`top-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34D399" stopOpacity="0.6" />
          <stop offset="1" stopColor="#06B6D4" stopOpacity="0.25" />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#10B981" stopOpacity="0.35" />
          <stop offset="1" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="80" cy="80" r="76" fill={`url(#glow-${uid})`} />
      <path d="M80 22l46 26v52L80 126 34 100V48z" fill="#10B981" fillOpacity="0.08" stroke="#34D399" strokeOpacity="0.6" strokeWidth="1.5" />
      <path d="M80 22l46 26-46 26-46-26z" fill={`url(#top-${uid})`} stroke="#34D399" strokeOpacity="0.7" strokeWidth="1.5" />
      <path d="M80 74v52M34 48l46 26 46-26" stroke="#34D399" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M72 98l6 6 12-13" stroke="#ECFDF5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="#34D399" fillOpacity="0.7">
        <circle cx="34" cy="48" r="2.5" />
        <circle cx="126" cy="48" r="2.5" />
        <circle cx="80" cy="22" r="2.5" />
        <circle cx="80" cy="126" r="2.5" />
      </g>
    </svg>
  );
}

/** Shield with a ballot check: landing page / auth pages hero. */
export function ShieldHeroArt({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 240" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`sh-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#10B981" stopOpacity="0.5" />
          <stop offset="1" stopColor="#06B6D4" stopOpacity="0.12" />
        </linearGradient>
        <radialGradient id={`sg-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#10B981" stopOpacity="0.3" />
          <stop offset="1" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="120" r="116" fill={`url(#sg-${uid})`} />
      <circle cx="120" cy="120" r="92" stroke="#fff" strokeOpacity="0.08" strokeDasharray="3 7" />
      <circle cx="120" cy="120" r="108" stroke="#fff" strokeOpacity="0.05" />
      <path d="M120 40l58 22v50c0 38-24 62-58 78-34-16-58-40-58-78V62z" fill={`url(#sh-${uid})`} stroke="#34D399" strokeOpacity="0.8" strokeWidth="1.8" />
      <path d="M120 58l42 16v38c0 28-17 46-42 58-25-12-42-30-42-58V74z" fill="#08090A" fillOpacity="0.5" stroke="#34D399" strokeOpacity="0.3" />
      <path d="M100 118l15 15 28-31" stroke="#ECFDF5" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
