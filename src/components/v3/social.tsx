/**
 * V3 social templates: six related formats, not one layout repeated.
 * Photography-led story, bold type, retro announcement, member portrait,
 * First Pride ticket and community noticeboard. All 4:5 (1080×1350) except
 * the story (9:16). Sample photos and placeholder names only.
 */
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PixelLion } from "@/components/brand/pixel-lion";
import { Print, SAMPLES, TapeLabel, RetroDialog, SampleSlip, type SampleKey } from "./kit";
import { DateStamp } from "@/components/brand/snapshot";
import { PrideTicket } from "./pride";

function Frame({ children, className = "", ratio = "aspect-[4/5]", label }: {
  children: React.ReactNode; className?: string; ratio?: string; label: string;
}) {
  return (
    <figure className="m-0">
      <div className={`@container relative isolate overflow-hidden rounded-[6px] ${ratio} ${className}`}>{children}</div>
      <figcaption className="mt-2 text-[0.8125rem] text-ink-muted">{label}</figcaption>
    </figure>
  );
}

function Handle({ light = false }: { light?: boolean }) {
  return (
    <span className={`absolute inset-x-[6cqw] bottom-[5cqw] flex items-center justify-between ${light ? "text-background" : "text-ink"}`}>
      <span className="flex items-center gap-[2cqw]">
        <LionMark size={22} className={light ? "text-gold" : "text-petrol"} />
        <span className="text-[3.6cqw] font-semibold" style={{ fontFamily: "var(--font-display)" }}>SimbaCasa</span>
      </span>
      <span className="retro text-[3.6cqw] leading-none opacity-80">BERLIN</span>
    </span>
  );
}

/** 1. Photography-led story (9:16). */
export function SocialStory() {
  return (
    <Frame ratio="aspect-[9/16]" className="v3-petrol" label="Story · photography-led (9:16)">
      <RayLines className="absolute -right-1/3 top-[30%] -z-10 w-[140%] text-background/[0.07]" />
      <div className="absolute inset-x-[7cqw] top-[9cqw]">
        <p className="v3-hero-title !whitespace-normal !text-[12cqw] text-background">Find your <span className="italic text-gold">people.</span></p>
      </div>
      <Print src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} tilt={-4} tape="top" sample eager className="absolute left-[8%] top-[30%] w-[78%]" />
      <Print src={SAMPLES.recordPlayer.src} alt={SAMPLES.recordPlayer.alt} tilt={5} eager className="absolute right-[7%] top-[55%] w-[46%]" aspect="aspect-[4/5]" />
      <Handle light />
    </Frame>
  );
}

/** 2. Bold type statement. */
export function SocialBold() {
  return (
    <Frame className="bg-gold" label="Post · bold statement (4:5)">
      <p className="absolute inset-x-[7cqw] top-[10cqw] text-[15cqw] font-extrabold leading-[0.88] tracking-[-0.045em] text-ink">
        Rooms.<br />Flatshares.<br />Sublets.<br /><span className="text-petrol">People.</span>
      </p>
      <Handle />
    </Frame>
  );
}

/** 3. Retro announcement: a genuine piece of news, in the early-desktop window. */
export function SocialAnnouncement() {
  return (
    <Frame className="v3-board" label="Post · retro announcement (4:5)">
      <div className="absolute inset-x-[8cqw] top-[16cqw]">
        <RetroDialog title="SimbaCasa.exe · news" className="!text-[4.6cqw]">
          <span className="block text-[6cqw] leading-[1.1]">Hello, Berlin.</span>
          <span className="mt-[2cqw] block text-[4.4cqw] leading-[1.2]">SimbaCasa is a verified home-sharing community. Rooms, flatshares, sublets: member to member.</span>
        </RetroDialog>
      </div>
      <p className="retro absolute left-[8cqw] top-[6cqw] text-[4cqw] text-petrol">ANNOUNCEMENT TEMPLATE</p>
      <PixelLion size={56} className="absolute bottom-[16cqw] right-[8cqw] text-gold" />
      <Handle />
    </Frame>
  );
}

/** 4. Member portrait, framed by rays. Placeholder name, sample photo. */
export function SocialPortrait() {
  return (
    <Frame className="bg-background" label="Post · member portrait (4:5)">
      <SunRays className="absolute left-1/2 top-[34%] -z-10 w-[100%] -translate-x-1/2 -translate-y-1/2 text-gold" />
      <Print src={SAMPLES.portraitStreet.src} alt={SAMPLES.portraitStreet.alt} tilt={-2} sample eager className="absolute left-[22%] top-[8%] w-[56%]" aspect="aspect-[4/5]" />
      <div className="absolute inset-x-0 top-[68%] bg-background px-[8cqw] pt-[3cqw]">
        <TapeLabel className="!text-[4.6cqw]">Meet the community</TapeLabel>
        <p className="display mt-[3cqw] text-[5.4cqw] italic leading-[1.1] text-ink">&ldquo;[Member quote, with consent]&rdquo;</p>
      </div>
      <Handle />
    </Frame>
  );
}

/** 5. The First Pride ticket. No live serial. */
export function SocialPride() {
  return (
    <Frame className="v3-petrol" label="Post · The First Pride (4:5)">
      <SunRays className="absolute -bottom-[30%] -left-[20%] -z-10 w-[110%] text-gold" />
      <p className="v3-title absolute inset-x-[7cqw] top-[9cqw] text-[11cqw] leading-[0.92] text-background">100 hosts.<br /><span className="italic text-gold">One new beginning.</span></p>
      <div className="absolute inset-x-[7cqw] top-[48%]">
        <PrideTicket notchBg="var(--color-petrol)" className="-rotate-3" />
      </div>
      <Handle light />
    </Frame>
  );
}

/** 6. Community noticeboard: two sample posts, same weight. */
export function SocialBoard() {
  return (
    <Frame className="v3-board" label="Post · community noticeboard (4:5)">
      <p className="retro absolute left-[7cqw] top-[7cqw] text-[5cqw] leading-none text-ink">ONE COMMUNITY. <span className="bg-gold px-[1cqw]">TWO SIDES.</span></p>
      <div className="absolute left-[7cqw] top-[17cqw] w-[48%]">
        <TapeLabel className="!text-[4.4cqw]">Home available</TapeLabel>
        <Print src={SAMPLES.windowLight.src} alt={SAMPLES.windowLight.alt} tilt={-3} eager className="mt-[3cqw]" />
        <p className="mt-[2cqw] text-[3.8cqw] font-semibold text-ink">Room in Neukölln</p>
      </div>
      <div className="absolute right-[7cqw] top-[48%] w-[44%]">
        <TapeLabel className="!text-[4.4cqw]" tilt={2}>Person looking</TapeLabel>
        <Print src={SAMPLES.reading.src} alt={SAMPLES.reading.alt} tilt={3} eager className="mt-[3cqw]" />
        <p className="mt-[2cqw] text-[3.8cqw] font-semibold text-ink">Room from March</p>
      </div>
      <SampleSlip className="right-[7cqw] top-[7cqw]">Sample posts</SampleSlip>
      <Handle />
    </Frame>
  );
}

export function SocialSetV3() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <SocialStory />
      <div className="grid content-start gap-6">
        <SocialBold />
      </div>
      <SocialAnnouncement />
      <SocialPortrait />
      <SocialPride />
      <SocialBoard />
    </div>
  );
}


/* ── V3.1 variations: full-bleed photography and minimal off-white type ── */

function FullBleed({ photo, ratio, label, children }: { photo: SampleKey; ratio?: string; label: string; children: React.ReactNode }) {
  const p = SAMPLES[photo];
  return (
    <Frame ratio={ratio} className="bg-ink" label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.src} alt={p.alt} className="absolute inset-0 -z-10 size-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
      {children}
      <SampleSlip className="right-[5cqw] top-[5cqw]">Sample photo</SampleSlip>
      <Handle light />
    </Frame>
  );
}

/** Full-bleed 4:5: one photograph, one line. */
export function SocialPhotoLine() {
  return (
    <FullBleed photo="familyTable" label="Post · full-bleed photo (4:5)">
      <DateStamp date={new Date("2026-11-21T12:00:00Z")} label="Sample" className="absolute left-[6cqw] top-[6cqw] !text-[5cqw]" />
      <p className="v3-title absolute inset-x-[6cqw] bottom-[16cqw] text-[10cqw] leading-[0.95] text-background">There&apos;s always room at the table.</p>
    </FullBleed>
  );
}

/** Full-bleed story: a quiet domestic moment, very little type. */
export function SocialPhotoStory() {
  return (
    <FullBleed photo="dishes" ratio="aspect-[9/16]" label="Story · full-bleed photo (9:16)">
      <p className="retro absolute left-[7cqw] bottom-[26cqw] text-[6cqw] leading-none text-gold">SOMEWHERE IN BERLIN</p>
      <p className="display absolute inset-x-[7cqw] bottom-[13cqw] text-[8cqw] italic leading-[1.05] text-background">Someone&apos;s kitchen. Soon, maybe yours.</p>
    </FullBleed>
  );
}

/** Minimal off-white: one Fraunces statement and the lion. */
export function SocialMinimalStatement() {
  return (
    <Frame className="v3-canvas" label="Post · minimal type (4:5)">
      <p className="v3-title absolute inset-x-[8cqw] top-[26%] text-[11.5cqw] leading-[0.95] text-ink">Rooms change hands. People stay.</p>
      <Handle />
    </Frame>
  );
}

/** Minimal off-white: a principle, numbered like a notice. */
export function SocialMinimalPledge() {
  return (
    <Frame className="v3-canvas" label="Post · minimal pledge (4:5)">
      <p className="retro absolute left-[8cqw] top-[8cqw] text-[4.6cqw] leading-none text-petrol">NOTICE NO. 01 · THE FAIR-PRICE PLEDGE</p>
      <span aria-hidden className="absolute left-[8cqw] right-[8cqw] top-[15cqw] h-[2px] bg-ink" />
      <p className="absolute inset-x-[8cqw] top-[30%] text-[9.5cqw] font-extrabold leading-[0.98] tracking-[-0.035em] text-ink">No profit on someone who needs a home.</p>
      <p className="absolute inset-x-[8cqw] top-[66%] text-[3.8cqw] leading-snug text-ink-muted">Hosts sign it. Anyone can report a price that seems unfair.</p>
      <Handle />
    </Frame>
  );
}

export function SocialVariationsV31() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <SocialPhotoStory />
      <div className="grid content-start gap-6"><SocialPhotoLine /></div>
      <SocialMinimalStatement />
      <SocialMinimalPledge />
    </div>
  );
}
