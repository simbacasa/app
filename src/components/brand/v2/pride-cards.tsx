/**
 * Iteration 02: three alternatives for The First Pride card.
 *
 * DESIGN PROPOSALS. Nothing in the database marks founding hosts or assigns
 * numbers yet, so every card here uses sample names and numbers. The offer
 * shown is the one from the brief (first 100 hosts, three months free); no
 * other benefit is implied.
 */
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PixelLion } from "@/components/brand/pixel-lion";
import { SAMPLE_PHOTOS as P, type SamplePhoto } from "@/lib/sample-photos";
import { SampleImg, RegNo } from "./analog";

type CardProps = { number?: number; name?: string; since?: string; className?: string };
const pad = (n: number) => String(n).padStart(3, "0");

/* ── A · Analogue membership pass ────────────────────────────────────── */

export function PassCard({ number = 27, name = "Leyla K.", since = "DEC 2026", className = "", photo = P.reading }:
  CardProps & { photo?: SamplePhoto }) {
  // A punched hole for a lanyard, cut out of the card itself.
  const hole = "radial-gradient(circle at 50% 18px, transparent 7px, #000 7.5px)";
  return (
    <figure className={`@container relative aspect-[5/7.4] w-full max-w-[300px] select-none bg-gold-tint text-petrol ${className}`}
            style={{ maskImage: hole, WebkitMaskImage: hole, borderRadius: 8,
                     boxShadow: "inset 0 0 0 1px rgb(1 78 76 / 0.18)" }}
            aria-label={`The First Pride pass, number ${pad(number)} of 100, ${name}. Sample.`}>
      <div className="flex h-full flex-col px-[8%] pt-[16%] pb-[7%]">
        <div className="flex items-center justify-between border-b-[1.5px] border-petrol pb-[3cqw]">
          <span className="flex items-center gap-[2cqw]">
            <LionMark size={20} className="text-petrol" />
            <span className="text-[max(0.5rem,3.4cqw)] font-bold tracking-[0.24em]">SIMBACASA</span>
          </span>
          <RegNo className="text-[max(0.75rem,5cqw)]">PASS {pad(number)}</RegNo>
        </div>

        <p className="display-black mt-[5cqw] text-[13cqw] leading-[0.86]">The First Pride</p>

        <div className="relative mt-[5cqw] grid grid-cols-[38%_1fr] gap-[4cqw]">
          <SampleImg photo={photo} className="aspect-[3/4] border-[1.5px] border-petrol" label={false} />
          <dl className="grid content-start gap-[2.6cqw] text-[max(0.5rem,3cqw)] font-semibold tracking-[0.16em]">
            {[["NAME", name], ["HOST SINCE", since], ["CITY", "BERLIN"]].map(([k, v]) => (
              <div key={k}>
                <dt className="opacity-70">{k}</dt>
                <dd className="retro border-b border-petrol/50 text-[max(0.875rem,6.4cqw)] leading-[1.05] tracking-normal text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          {/* Rubber stamp over the photo corner. */}
          <div className="stamp-ink pointer-events-none absolute -left-[7%] top-[56%] w-[44%] -rotate-[14deg] text-petrol" aria-hidden>
            <svg viewBox="0 0 100 100" className="w-full overflow-visible">
              <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3" />
              <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <defs><path id="stamp-arc" d="M50 50 m-31 0 a31 31 0 1 1 62 0 a31 31 0 1 1 -62 0" /></defs>
              <text fontSize="10.5" fontWeight="800" letterSpacing="2.2" fill="currentColor" fontFamily="var(--font-inter)">
                <textPath href="#stamp-arc" textLength="190">FOUNDING HOST · 001 to 100 ·</textPath>
              </text>
              <text x="50" y="57" textAnchor="middle" fontSize="20" fill="currentColor" fontFamily="var(--font-vt323)">{pad(number)}</text>
            </svg>
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-[4cqw]">
          <p className="text-[max(0.5rem,3.1cqw)] leading-snug">
            Three months on us.<br />Here from the beginning.
          </p>
          <RegNo className="shrink-0 text-[max(0.75rem,4.4cqw)] text-petrol/70">SAMPLE</RegNo>
        </div>
      </div>
    </figure>
  );
}

/* ── B · Numbered event ticket ───────────────────────────────────────── */

export function TicketCard({ number = 27, name = "Leyla K.", className = "", perfBg = "var(--color-background)" }:
  CardProps & { perfBg?: string }) {
  const notch = (side: "top" | "bottom") =>
    <span aria-hidden className={`absolute right-[27%] z-[3] size-5 translate-x-1/2 rounded-full ${side === "top" ? "-top-2.5" : "-bottom-2.5"}`}
          style={{ background: perfBg }} />;
  return (
    <figure className={`@container relative grid aspect-[2.25/1] w-full max-w-[520px] select-none grid-cols-[73%_27%] ${className}`}
            style={{ filter: "drop-shadow(0 14px 16px rgb(16 38 36 / 0.28))" }}
            aria-label={`The First Pride ticket, number ${pad(number)} of 100, ${name}. Sample.`}>
      {notch("top")}{notch("bottom")}
      <div className="surface-petrol grain relative overflow-hidden rounded-l-[6px] p-[5.5cqw] pr-[4cqw]">
        <RayLines className="absolute -right-[40%] -top-[60%] w-[110%] text-background/[0.13]" />
        <div className="relative z-[2] flex h-full flex-col">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-[1.6cqw]">
              <LionMark size={18} className="text-gold" />
              <span className="text-[max(0.5rem,2.1cqw)] font-bold tracking-[0.26em] text-background/90">SIMBACASA PRESENTS</span>
            </span>
            <RegNo className="text-[max(0.6875rem,2.9cqw)] text-gold">ADMIT ONE HOST</RegNo>
          </div>
          <p className="display-black mt-auto text-[9.6cqw] leading-[0.86] text-background">The First Pride</p>
          <div className="mt-[2.4cqw] flex flex-wrap items-baseline gap-x-[3cqw]">
            <span className="campaign text-[4.2cqw] text-gold">Three months on us.</span>
            <span className="text-[max(0.5625rem,2.2cqw)] text-background/80">Berlin · first 100 hosts · {name}</span>
          </div>
        </div>
      </div>
      <div className="relative overflow-hidden rounded-r-[6px] bg-gold text-ink">
        <span aria-hidden className="perforation absolute inset-y-2 left-0 w-2 -translate-x-1/2" style={{ ["--perf-bg" as string]: perfBg }} />
        <div className="flex h-full flex-col items-center justify-center gap-[1cqw] px-[2cqw] text-center">
          <span className="text-[max(0.5rem,1.9cqw)] font-bold tracking-[0.22em]">NO.</span>
          <span className="retro text-[13cqw] leading-[0.78]">{pad(number)}</span>
          <span className="retro text-[3.4cqw] leading-none">/ 100</span>
          <SunRays className="mt-[1.6cqw] w-[30%]" />
        </div>
      </div>
    </figure>
  );
}

/* ── C · Independent community card ──────────────────────────────────── */

export function ClubCard({ number = 27, name = "Leyla K.", since = "'26", className = "" }: CardProps) {
  return (
    <figure className={`@container relative aspect-[1.586/1] w-full max-w-[460px] select-none overflow-hidden bg-gold text-ink ${className}`}
            style={{ borderRadius: 4, boxShadow: "0 1px 0 rgb(255 255 255 / 0.3) inset, 0 12px 22px -14px rgb(16 38 36 / 0.55)" }}
            aria-label={`The First Pride member card, number ${pad(number)}, ${name}. Sample.`}>
      {/* Halftone sun, printed in a second colour slightly off register. */}
      <div aria-hidden className="halftone absolute -right-[12%] -bottom-[38%] aspect-square w-[62%] rounded-full text-ink/25" />
      <div className="relative grid h-full grid-cols-[1fr_auto] gap-[3cqw] p-[5cqw]">
        <div className="flex min-w-0 flex-col">
          <p className="text-[max(0.5rem,2.2cqw)] font-bold tracking-[0.3em]">SIMBACASA · BERLIN</p>
          <p className="relative mt-[2cqw] campaign text-[17cqw] uppercase leading-[0.78]">
            <span aria-hidden className="absolute left-[0.6cqw] top-[0.6cqw] text-petrol/80">Member</span>
            <span className="relative">Member</span>
          </p>
          <p className="display mt-[2.4cqw] text-[5.2cqw] leading-none"><span className="display-black">The First Pride</span></p>
          <div className="mt-auto flex items-end gap-[4cqw] text-[max(0.5625rem,2.4cqw)]">
            <div>
              <p className="font-bold tracking-[0.2em] opacity-70">NAME</p>
              <p className="retro text-[max(0.875rem,4.6cqw)] leading-none">{name}</p>
            </div>
            <div>
              <p className="font-bold tracking-[0.2em] opacity-70">SINCE</p>
              <p className="retro text-[max(0.875rem,4.6cqw)] leading-none">{since}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end justify-between">
          <PixelLion size={64} className="text-ink" />
          <p className="retro text-right text-[12cqw] leading-[0.8]">{pad(number)}</p>
        </div>
      </div>
    </figure>
  );
}

/* ── Formats ─────────────────────────────────────────────────────────── */

/** Instagram story, 9:16. The ticket, torn off and pinned to a petrol field. */
export function PrideStory({ number = 27, className = "" }: { number?: number; className?: string }) {
  return (
    <div className={`surface-petrol grain @container relative aspect-[9/16] w-full overflow-hidden ${className}`}>
      <SunRays className="absolute -bottom-[16%] left-1/2 w-[150%] -translate-x-1/2 text-gold" />
      <div className="relative z-[2] flex h-full flex-col p-[8cqw]">
        <p className="retro text-[6cqw] leading-none text-gold">'26 12 06 · BERLIN</p>
        <p className="campaign mt-[8cqw] text-[15cqw] text-background">I&apos;m host</p>
        <p className="retro text-[34cqw] leading-[0.78] text-gold">No.{pad(number)}</p>
        <p className="display-black mt-[2cqw] text-[9cqw] leading-[0.92] text-background">of The First Pride.</p>
        <div className="mt-[8cqw] -rotate-[5deg]">
          <TicketCard number={number} perfBg="var(--color-petrol)" className="max-w-none" />
        </div>
      </div>
    </div>
  );
}

/** As printed: the pass on card stock, with crop marks. */
export function PrintProof({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const mark = "absolute size-5 border-ink/60";
  return (
    <div className={`relative bg-surface px-10 py-10 ${className}`} style={{ boxShadow: "0 1px 2px rgb(16 38 36 / 0.12)" }}>
      <span aria-hidden className={`${mark} left-4 top-4 border-r border-b`} />
      <span aria-hidden className={`${mark} right-4 top-4 border-l border-b`} />
      <span aria-hidden className={`${mark} left-4 bottom-4 border-r border-t`} />
      <span aria-hidden className={`${mark} right-4 bottom-4 border-l border-t`} />
      {children}
      <p className="retro absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.8125rem] text-ink-muted">
        85 × 126 MM · 2 COLOURS · UNCOATED
      </p>
    </div>
  );
}

/** The small recognition mark next to a host's name on their profile. */
export function PrideBadge({ number = 27 }: { number?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm bg-gold px-1.5 py-0.5 text-[0.75rem] font-semibold text-ink">
      <SunRays className="size-3.5" />
      First Pride <span className="retro text-[0.9375rem] leading-none">{pad(number)}</span>
    </span>
  );
}
