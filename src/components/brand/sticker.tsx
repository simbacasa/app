/**
 * Community stickers. Three families, never mixed up:
 *
 * 1. Trust    — confirms a verified fact.          (simba-verified)
 * 2. Recognition — celebrates a contribution.     (first-pride, beginning)
 * 3. Editorial — brand personality, claims nothing. (fair, home)
 *
 * White die-cut outline, a 3–7° tilt, petrol/gold/off-white only.
 * In functional screens use <VerifiedMark/> instead: stickers are for brand
 * moments (homepage, profile header, campaign, success states).
 *
 * "Fair is fair." is an editorial line, never a badge on a listing: nothing
 * assesses prices, so nothing may certify them.
 */
import type { CSSProperties } from "react";

export type StickerKind = "simba-verified" | "first-pride" | "fair" | "home" | "beginning";

const DISPLAY = "var(--font-fraunces), Georgia, serif";
const SANS = "var(--font-inter), system-ui, sans-serif";
const RETRO = "var(--font-vt323), monospace";
const PETROL = "#014E4C", GOLD = "#FDA52F", OFF = "#FAF6EF", INK = "#102624", GOLD_TINT = "#FFF1DC";

const OUTLINE = { stroke: "#fff", strokeWidth: 7, paintOrder: "stroke", strokeLinejoin: "round" } as const;

function scallop(cx: number, cy: number, r: number, depth: number, n: number): string {
  let d = "";
  const steps = n * 12;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const rr = r - depth * (0.5 - 0.5 * Math.cos(n * a));
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d + "Z";
}

export function Sticker({
  kind, size = 132, tilt, number = "027", className = "", animate = false, delay = 0,
}: {
  kind: StickerKind; size?: number; tilt?: number; number?: string;
  className?: string; animate?: boolean; delay?: number;
}) {
  const t = tilt ?? DEFAULT_TILT[kind];
  const style: CSSProperties & { "--tilt": string } = {
    width: size, transform: `rotate(${t}deg)`, "--tilt": `${t}deg`,
    filter: "drop-shadow(0 1px 1.5px rgb(16 38 36 / 0.22))",
    animationDelay: delay ? `${delay}ms` : undefined,
  };
  return (
    <span className={`inline-block shrink-0 ${animate ? "animate-sticker" : ""} ${className}`}
          style={style} role="img" aria-label={LABEL[kind]}>
      {ART[kind](number)}
    </span>
  );
}

const DEFAULT_TILT: Record<StickerKind, number> = {
  "simba-verified": -5, "first-pride": 4, fair: -6, home: 3, beginning: -3,
};

const LABEL: Record<StickerKind, string> = {
  "simba-verified": "Sticker: Simba-verified. Everyone verifies.",
  "first-pride": "Sticker: The First Pride",
  fair: "Sticker: Fair is fair.",
  home: "Sticker: Good to be home.",
  beginning: "Sticker: Here from the beginning.",
};

const ART: Record<StickerKind, (n: string) => React.ReactNode> = {
  "simba-verified": () => (
    <svg viewBox="0 0 140 140" className="block w-full h-auto overflow-visible">
      <defs>
        <path id="sv-ring" d="M70 70 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
      </defs>
      <path d={scallop(70, 70, 62, 5, 20)} fill={PETROL} {...OUTLINE} />
      <circle cx={70} cy={70} r={34} fill="none" stroke={GOLD} strokeWidth={0.8} opacity={0.6} />
      <text fill={OFF} style={{ fontFamily: SANS, fontSize: 8.4, fontWeight: 650 }}>
        <textPath href="#sv-ring" startOffset="0" textLength={272} lengthAdjust="spacing">SIMBA-VERIFIED · EVERYONE VERIFIES ·</textPath>
      </text>
      <image href="/brand/lion-gold.png" x={50} y={48} width={40} height={44} preserveAspectRatio="xMidYMid meet" />
    </svg>
  ),

  "first-pride": (n) => (
    <svg viewBox="0 0 170 104" className="block w-full h-auto overflow-visible">
      {/* A ticket: notched sides like a torn admission stub. */}
      <path d="M8 6h154a2 2 0 012 2v28a14 14 0 000 32v28a2 2 0 01-2 2H8a2 2 0 01-2-2V68a14 14 0 000-32V8a2 2 0 012-2z"
            fill={GOLD} {...OUTLINE} />
      <line x1={24} x2={146} y1={30} y2={30} stroke={INK} strokeWidth={0.8} strokeDasharray="2 3" />
      <text x={85} y={22} textAnchor="middle" fill={INK}
            style={{ fontFamily: SANS, fontSize: 8, fontWeight: 700, letterSpacing: "0.24em" }}>SIMBACASA</text>
      <text x={85} y={60} textAnchor="middle" fill={INK}
            style={{ fontFamily: DISPLAY, fontSize: 20, fontStyle: "italic", fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>
        The First Pride
      </text>
      <text x={85} y={86} textAnchor="middle" fill={PETROL} style={{ fontFamily: RETRO, fontSize: 19 }}>
        No. {n} / 100
      </text>
    </svg>
  ),

  fair: () => (
    <svg viewBox="0 0 130 130" className="block w-full h-auto overflow-visible">
      <defs>
        <pattern id="ht" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="0.9" fill={PETROL} opacity="0.55" />
        </pattern>
      </defs>
      <circle cx={65} cy={65} r={58} fill={OFF} {...OUTLINE} />
      <circle cx={65} cy={65} r={58} fill="url(#ht)" />
      <circle cx={65} cy={65} r={44} fill={OFF} />
      <text x={65} y={62} textAnchor="middle" fill={PETROL}
            style={{ fontFamily: DISPLAY, fontSize: 23, fontVariationSettings: '"SOFT" 100' }}>Fair</text>
      <text x={65} y={84} textAnchor="middle" fill={PETROL}
            style={{ fontFamily: DISPLAY, fontSize: 20, fontStyle: "italic", fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>is fair.</text>
    </svg>
  ),

  home: () => (
    <svg viewBox="0 0 156 92" className="block w-full h-auto overflow-visible">
      <path d="M10 8h136a4 4 0 014 4v54a4 4 0 01-4 4H62l-16 14-2-14H10a4 4 0 01-4-4V12a4 4 0 014-4z"
            fill={PETROL} {...OUTLINE} />
      <g transform="translate(26 39)" fill={GOLD}>
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={-1} y={-12} width={2} height={6} rx={1} transform={`rotate(${i * 36})`} />
        ))}
      </g>
      <text x={44} y={36} fill={OFF}
            style={{ fontFamily: DISPLAY, fontSize: 19, fontStyle: "italic", fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>Good to be</text>
      <text x={44} y={58} fill={OFF}
            style={{ fontFamily: DISPLAY, fontSize: 22, fontVariationSettings: '"SOFT" 50' }}>home.</text>
    </svg>
  ),

  beginning: () => (
    <svg viewBox="0 0 168 96" className="block w-full h-auto overflow-visible">
      <ellipse cx={84} cy={48} rx={78} ry={42} fill={GOLD_TINT} {...OUTLINE} />
      <ellipse cx={84} cy={48} rx={70} ry={34} fill="none" stroke={PETROL} strokeWidth={0.8} strokeDasharray="1.5 2.5" />
      <text x={84} y={42} textAnchor="middle" fill={INK}
            style={{ fontFamily: DISPLAY, fontSize: 16, fontStyle: "italic", fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>Here from the</text>
      <text x={84} y={64} textAnchor="middle" fill={PETROL}
            style={{ fontFamily: DISPLAY, fontSize: 21, fontVariationSettings: '"SOFT" 50' }}>beginning.</text>
    </svg>
  ),
};
