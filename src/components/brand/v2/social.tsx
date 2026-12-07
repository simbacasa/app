/**
 * Iteration 02: a more varied social set, and the two header tones.
 * Static compositions for review; nothing here posts or navigates.
 */
import { SAMPLE_PHOTOS as P } from "@/lib/sample-photos";
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays } from "@/components/brand/sun-rays";
import { Sticker } from "@/components/brand/sticker";
import { DateStamp } from "@/components/brand/snapshot";
import { SampleImg, SampleTag, OsWindow, PixelIcon, Pin, Tape, RegNo } from "./analog";

const tile = "@container relative aspect-[4/5] w-full overflow-hidden";

export function SocialSet() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <Tile label="Photography-led"><PhotoPost /></Tile>
      <Tile label="Bold statement"><StatementPost /></Tile>
      <Tile label="Retro announcement"><AnnouncementPost /></Tile>
      <Tile label="Member portrait"><PortraitPost /></Tile>
      <Tile label="Sticker-led"><StickerPost /></Tile>
      <Tile label="Noticeboard"><BoardPost /></Tile>
    </div>
  );
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure>
      {children}
      <figcaption className="mt-2 text-meta text-ink-muted">{label}</figcaption>
    </figure>
  );
}

function PhotoPost() {
  return (
    <div className={`${tile} bg-ink`}>
      <div className="absolute inset-0"><SampleImg photo={P.keys} className="size-full" /></div>
      <DateStamp date={new Date("2026-11-30T12:00:00Z")} className="absolute right-[5cqw] top-[5cqw]" label="Sample date" />
      <div className="absolute inset-x-[4cqw] bottom-[4cqw] flex items-end justify-between gap-3 bg-background px-[4cqw] py-[3.5cqw]">
        <p className="display text-[6.2cqw] leading-[1.05]">Keys changed hands in Neukölln.</p>
        <LionMark size={26} className="shrink-0 text-petrol" />
      </div>
    </div>
  );
}

function StatementPost() {
  return (
    <div className={`${tile} bg-gold p-[7%] text-ink`}>
      <p className="campaign text-[17.5cqw] uppercase">Your next flat&shy;mate is</p>
      <p className="display-black mt-[1cqw] text-[20cqw] leading-[0.8] italic text-petrol">in here.</p>
      <div className="absolute inset-x-[7cqw] bottom-[6cqw] flex items-center justify-between">
        <span className="flex items-center gap-2"><LionMark size={22} className="text-ink" /><span className="text-[3.4cqw] font-bold tracking-[0.24em]">SIMBACASA</span></span>
        <RegNo className="text-[4.4cqw]">BERLIN</RegNo>
      </div>
    </div>
  );
}

function AnnouncementPost() {
  return (
    <div className={`${tile} bg-petrol-tint p-[7%]`}>
      <div className="absolute inset-0 halftone text-petrol/[0.12]" aria-hidden />
      <OsWindow title="announcement.txt" className="absolute inset-x-[7%] top-1/2 -translate-y-[60%]" bodyClassName="p-[5cqw]">
        <div className="flex items-start gap-[3cqw]">
          <PixelIcon name="note" size={36} className="shrink-0 text-petrol" />
          <div>
            <p className="retro text-[6.4cqw] leading-[1.05] text-ink">&gt; THE FIRST PRIDE IS OPEN_</p>
            <p className="mt-[3cqw] text-[4.2cqw] leading-snug text-ink">
              The first 100 hosts get three months on us.
            </p>
          </div>
        </div>
        <div className="mt-[5cqw] flex justify-end gap-[2cqw]">
          <span className="border-[1.5px] border-ink px-[4cqw] py-[1cqw] text-[3.6cqw] font-semibold shadow-[2px_2px_0_var(--color-ink)]">Later</span>
          <span className="border-[1.5px] border-ink bg-gold px-[4cqw] py-[1cqw] text-[3.6cqw] font-semibold shadow-[2px_2px_0_var(--color-ink)]">Share a home</span>
        </div>
      </OsWindow>
      <p className="absolute inset-x-[7cqw] bottom-[6cqw] flex items-center gap-2 text-[3.4cqw] font-bold tracking-[0.24em] text-petrol">
        <LionMark size={20} className="text-petrol" /> SIMBACASA
      </p>
    </div>
  );
}

function PortraitPost() {
  return (
    <div className={`${tile} bg-background`}>
      <div className="absolute inset-x-0 top-0 h-[74%]"><SampleImg photo={P.portrait} className="size-full" /></div>
      <div className="absolute inset-x-0 bottom-0 h-[26%] px-[6cqw] py-[4cqw]">
        <p className="display text-[5.6cqw] leading-[1.12]">“[A line in the member&apos;s own words.]”</p>
        <p className="mt-[2cqw] text-[3.4cqw] font-semibold tracking-[0.12em] text-petrol uppercase">[Name] · host in [area]</p>
      </div>
      <SunRays className="absolute right-[5cqw] top-[64%] w-[18cqw] text-gold" />
    </div>
  );
}

function StickerPost() {
  return (
    <div className={`${tile} bg-background`}>
      <div className="absolute left-[8%] top-[9%]"><Sticker kind="home" size={150} tilt={-8} /></div>
      <div className="absolute right-[6%] top-[30%]"><Sticker kind="simba-verified" size={120} tilt={6} /></div>
      <div className="absolute left-[16%] bottom-[18%]"><Sticker kind="fair" size={110} tilt={-3} /></div>
      <p className="campaign absolute right-[7cqw] bottom-[7cqw] text-right text-[9cqw] text-ink">
        Home.<br />Verified.<br /><span className="text-petrol">Fair.</span>
      </p>
    </div>
  );
}

function BoardPost() {
  return (
    <div className={`${tile} graph-paper p-[7%]`}>
      <p className="retro text-[5cqw] leading-none text-petrol">THIS WEEK ON THE BOARD</p>
      <div className="relative mt-[6cqw] w-[66%] -rotate-[3deg] bg-surface p-[2cqw] pb-[3cqw] shadow-[0_8px_14px_-10px_rgb(16_38_36/0.6)]">
        <Pin className="-top-1.5 left-1/2 -translate-x-1/2" />
        <SampleImg photo={P.window} className="aspect-[4/3]" />
        <p className="mt-[2cqw] text-[3.8cqw] font-semibold">Room · Prenzlauer Berg</p>
      </div>
      <div className="absolute right-[7cqw] bottom-[12cqw] w-[56%] rotate-[3deg] bg-surface px-[4cqw] py-[4cqw] shadow-[0_8px_14px_-10px_rgb(16_38_36/0.6)]">
        <Tape className="-top-2.5 left-4" />
        <p className="text-[3.8cqw] font-semibold">Mia is looking</p>
        <p className="display mt-[1.5cqw] text-[4.6cqw] leading-snug">“Two months, near the canal, I bring plants.”</p>
      </div>
      <SampleTag className="absolute left-[7cqw] bottom-[6cqw]">Sample notes</SampleTag>
    </div>
  );
}

/* ── Headers ─────────────────────────────────────────────────────────── */

export function HeaderMock({ tone, mobile = false }: { tone: "light" | "petrol"; mobile?: boolean }) {
  const light = tone === "light";
  const nav = light ? "text-ink-muted" : "text-background/80";
  return (
    <div className={`${light ? "bg-background border-b border-line" : "surface-petrol"} ${mobile ? "w-full" : "w-full"}`}>
      <div className="flex h-14 items-center justify-between gap-2 px-4">
        <span className="flex items-center gap-2.5">
          <LionMark size={mobile ? 34 : 32} className={light ? "text-petrol" : "text-gold"} />
          <span className={`display leading-none tracking-tight ${mobile ? "text-[1.25rem]" : "text-[1.375rem]"} ${light ? "text-ink" : "text-background"}`}>
            Simba<em>Casa</em>
          </span>
        </span>
        <span className="flex items-center gap-1 text-sm">
          {!mobile && <span className={`px-3 py-1.5 ${nav}`}>About</span>}
          {!mobile && <span className={`px-3 py-1.5 ${nav}`}>My posts</span>}
          {!mobile && <span className={`px-3 py-1.5 ${nav}`}>Profile</span>}
          <span className={`btn ${light ? "btn-primary" : "btn-gold"} ml-1 !min-h-9 !py-1.5`}>Post</span>
          {mobile && (
            <span aria-hidden className={`ml-1 grid size-9 place-items-center ${light ? "text-ink" : "text-background"}`}>
              <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h14M3 10h14M3 14h14" /></svg>
            </span>
          )}
        </span>
      </div>
    </div>
  );
}


