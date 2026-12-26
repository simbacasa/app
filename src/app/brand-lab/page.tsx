import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import type { Metadata } from "next";
import { recentHomes, type ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { toDayNumber } from "@/lib/dates";
import type { ResultListing } from "@/lib/search";
import { LionMark, Lockup } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PixelLion } from "@/components/brand/pixel-lion";
import { SnapshotPhoto, PhotoPlaceholder } from "@/components/brand/snapshot";
import { Sticker } from "@/components/brand/sticker";
import { VerifiedMark, PledgeMark } from "@/components/brand/trust";
import { HappyPopup } from "@/components/brand/happy-popup";
import { FirstPrideCard } from "@/components/brand/member-card";
import { ListingCard } from "@/components/listing-card";
import { HomeSearchCard } from "@/components/home-search-card";
import { MembershipPicker } from "@/components/membership-picker";
import { Avatar } from "@/components/avatar";
import { PopupDemo, StickerReplay, PixelReplay, ControlsDemo } from "./demos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Brand Lab · SimbaCasa",
  robots: { index: false, follow: false },
};

/*
 * The Brand Lab: Warm Web, presented. A review surface for the team, not a
 * product page. Everything shown here is the real component used in the
 * product, so what's approved here is what ships.
 */
export default async function BrandLabPage() {
  // The page renders alongside its layout, so it checks access itself.
  if (process.env.VERCEL_ENV === "production") notFound();
  const viewer = await currentUser();
  if (!viewer || !onboardingReady(viewer)) notFound();
  const homes = await recentHomes(6);
  const today = new Date();

  return (
    <div className="pb-10">
      <Cover today={today} />
      <Index />

      <Section n="01" id="principles" title={<>Modern by design. <em>Human by nature.</em></>}
               intro="Warm Web is the internal name for the direction: the clarity of a product you trust with your home search, plus the warmth of the early internet, when communities were made of people rather than feeds. About 95% of the product stays quiet and modern. The other 5% is where you recognise us.">
        <Principles />
      </Section>

      <Section n="02" id="logo" title="The lion looks after the home."
               intro="The original mark, untouched. Twenty sun rays become a mane; the face sits in the space between them. Below: where it can live and where it can't.">
        <LogoUsage />
      </Section>

      <Section n="03" id="colour" title={<>Petrol is trust. <em>Gold is appreciation.</em></>}
               intro="Eight fixed colours. Petrol leads (actions, navigation, verification). Off-white is the canvas. Gold is sunlight: celebration and recognition, kept under about a tenth of any screen and never as text on light backgrounds.">
        <Colour />
      </Section>

      <Section n="04" id="type" title="Three voices, one person."
               intro="Fraunces speaks when it matters. Inter does the work. VT323 is a wink, used for dates and numbers only.">
        <Typography />
      </Section>

      <Section n="05" id="rays" title="The sun-ray device."
               intro="The mane without the face: the logo's own twenty rays, eighteen degrees apart, tapering inward. Cropped, it becomes the thing you recognise when the logo isn't on screen.">
        <Rays />
      </Section>

      <Section n="06" id="stickers" title="Stickers, stamps and badges."
               intro="Three families that never blur: trust badges confirm a checked fact; recognition badges celebrate a contribution; editorial stickers carry personality and claim nothing.">
        <Stickers />
      </Section>

      <Section n="07" id="retro" title={<>Moments of <em>discovery.</em></>}
               intro="The 90s show up only where something good happens: a pop-up when you're verified, a pixel lion while something loads, a date stamp in the corner of a home. Never in forms, never in errors.">
        <Retro />
      </Section>

      <Section n="08" id="photography" title="Real homes, real light."
               intro="Listing photos stay exactly as members took them: no filters, no crops that hide things. The only addition is the snapshot stamp, the day the home was shared.">
        <Photography homes={homes} />
      </Section>

      <Section n="09" id="product" title="The product core."
               intro="Quiet, fast, consistent. Borders and type create the hierarchy; no floating cards, no heavy shadows, no pills. Corners of 2 to 6px, a 4px spacing grid, 44px touch targets.">
        <Product homes={homes} />
      </Section>

      <Section n="10" id="pride" title={<>The First <em>Pride.</em></>}
               intro="The launch campaign, inside the brand rather than beside it: no separate logo, no separate palette. Numbered cards and the founding sticker are proposals, not yet backed by data.">
        <Pride />
      </Section>

      <Section n="11" id="social" title="Out in the world."
               intro="Four editorial formats for Instagram and the Telegram group, built from the same handful of elements. Names, quotes and numbers here are samples.">
        <Social homes={homes} />
      </Section>

      <Section n="12" id="alternatives" title="Alternatives on the table."
               intro="Where there is more than one good answer, both are here. Pick one in review.">
        <Alternatives />
      </Section>

      <Section n="13" id="open" title="Still open.">
        <Open />
      </Section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */

function Cover({ today }: { today: Date }) {
  return (
    <header className="surface-petrol grain on-petrol relative overflow-hidden">
      <SunRays className="absolute -right-[22%] -top-[40%] w-[min(820px,95vw)] text-gold animate-rays" />
      <div className="relative z-[2] mx-auto max-w-6xl px-4 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <p className="retro text-retro text-gold">BRAND LAB · WARM WEB · <DateStampInline date={today} /></p>
        <h1 className="display text-hero mt-6 max-w-[11ch] text-background">
          A more human way to <em>find home.</em>
        </h1>
        <p className="mt-6 max-w-lg text-body text-background/85">
          The SimbaCasa identity, evolved: what stays, what&apos;s new and how it
          feels inside the product. Everything on this page is a working
          component.
        </p>
        <Link href="/brand-lab/02" className="btn btn-gold mt-8">See Iteration 02</Link>{" "}<Link href="/brand-lab/v3" className="btn btn-primary mt-8">See V3, approved</Link>
      </div>
    </header>
  );
}

function DateStampInline({ date }: { date: Date }) {
  const yy = String(date.getUTCFullYear()).slice(2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return <>&apos;{yy} {mm} {dd}</>;
}

const SECTIONS = [
  ["principles", "Principles"], ["logo", "Logo"], ["colour", "Colour"], ["type", "Type"],
  ["rays", "Sun rays"], ["stickers", "Stickers"], ["retro", "Retro moments"], ["photography", "Photography"],
  ["product", "Product core"], ["pride", "The First Pride"], ["social", "Social"],
  ["alternatives", "Alternatives"], ["open", "Open questions"],
] as const;

function Index() {
  return (
    <nav aria-label="Brand Lab sections" className="sticky top-0 z-20 border-b border-line bg-background/95 backdrop-blur-[2px]">
      <div className="mx-auto max-w-6xl px-4 no-scrollbar overflow-x-auto">
        <ol className="flex gap-5 py-3 text-sm whitespace-nowrap">
          {SECTIONS.map(([id, label], i) => (
            <li key={id}>
              <a href={`#${id}`} className="text-ink-muted hover:text-ink">
                <span className="retro text-[1rem] text-petrol mr-1.5">{String(i + 1).padStart(2, "0")}</span>{label}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

function Section({ n, id, title, intro, children }: {
  n: string; id: string; title: React.ReactNode; intro?: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-14 mx-auto max-w-6xl px-4 pt-20 sm:pt-28">
      <div className="rule-ink pt-5 grid gap-4 sm:grid-cols-[6rem_1fr]">
        <span className="retro text-[1.75rem] leading-none text-petrol">{n}</span>
        <div>
          <h2 className="display text-editorial max-w-[20ch]">{title}</h2>
          {intro && <p className="mt-4 max-w-2xl text-body text-ink-muted">{intro}</p>}
        </div>
      </div>
      <div className="mt-10 sm:mt-14">{children}</div>
    </section>
  );
}

function Note({ kind, children }: { kind: "established" | "proposal" | "explore"; children: React.ReactNode }) {
  const label = { established: "Established", proposal: "New proposal", explore: "Needs exploring" }[kind];
  const cls = {
    established: "bg-petrol text-white",
    proposal: "bg-gold text-ink",
    explore: "bg-surface text-ink border border-line-strong",
  }[kind];
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted">
      <span className={`badge shrink-0 ${cls}`}>{label}</span>
      <span>{children}</span>
    </p>
  );
}

/* 01 ───────────────────────────────────────────────────────────────────── */

function Principles() {
  const items: [string, string][] = [
    ["People before properties.", "Every home has a person behind it. Searches get the same space as offers."],
    ["Trust without coldness.", "Verification is a shared agreement, said warmly and precisely."],
    ["Character without clutter.", "A few signature elements, used rarely, do more than constant decoration."],
    ["Fairness without hierarchy.", "Hosts, seekers and every contribution level look exactly the same."],
    ["Nostalgia without imitation.", "The early web's human qualities, not its technical limits."],
  ];
  return (
    <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([h, p], i) => (
        <li key={h} className="border-t border-line pt-4">
          <span className="retro text-[1.25rem] text-petrol">{String(i + 1).padStart(2, "0")}</span>
          <p className="display mt-2 text-[1.5rem] leading-tight">{h}</p>
          <p className="mt-2 text-sm text-ink-muted">{p}</p>
        </li>
      ))}
      <li className="border-t border-line pt-4 sm:col-span-2 lg:col-span-1">
        <p className="kicker text-ink-muted">Layers</p>
        <div className="mt-3 flex h-10 overflow-hidden rounded-sm border border-line">
          <div className="bg-surface grid place-items-center text-xs font-medium" style={{ width: "94%" }}>A · Product core</div>
          <div className="bg-gold grid place-items-center text-xs font-medium" style={{ width: "6%" }} title="B · Brand layer" />
        </div>
        <p className="mt-2 text-sm text-ink-muted">
          Search, cards, forms, profiles, settings: layer A. Homepage hero, About, success and empty states, campaign, social: layer B (60 to 80% modern).
        </p>
      </li>
    </ol>
  );
}

/* 02 ───────────────────────────────────────────────────────────────────── */

function LogoUsage() {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Tile className="surface-petrol grain aspect-[4/3]" caption="Primary: gold on petrol. The logo's own field.">
          <Lockup size={88} className="text-background" />
        </Tile>
        <Tile className="bg-surface border border-line aspect-[4/3]" caption="Secondary: petrol on off-white or white.">
          <Lockup size={88} className="text-petrol" markClassName="text-petrol" />
        </Tile>
        <Tile className="bg-background border border-line aspect-[4/3]" caption="Monochrome: ink, for print, stamps and faxes of the future.">
          <LionMark size={120} className="text-ink" />
        </Tile>
        <Tile className="bg-ink aspect-[4/3]" caption="Reversed: off-white on ink or petrol, when gold would be too loud.">
          <LionMark size={120} className="text-background" />
        </Tile>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="card p-6">
          <p className="kicker text-ink-muted">Clear space</p>
          <div className="mt-5 grid place-items-center">
            <div className="relative surface-petrol p-[22px] outline-dashed outline-1 outline-gold/60 -outline-offset-[22px]">
              <LionMark size={88} className="text-gold" />
            </div>
          </div>
          <p className="mt-4 text-sm text-ink-muted">Keep a quarter of the mark&apos;s height free on every side.</p>
        </div>
        <div className="card p-6">
          <p className="kicker text-ink-muted">Small sizes</p>
          <div className="mt-5 flex items-end gap-5">
            {[48, 32, 24, 20].map((s) => (
              <div key={s} className="text-center">
                <span className="surface-petrol inline-grid place-items-center rounded-sm" style={{ width: s + 12, height: s + 12 }}>
                  <LionMark size={s} className="text-gold" />
                </span>
                <p className="mt-1.5 text-xs text-ink-muted tabular-nums">{s}px</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-muted">20px is the floor on screen. Below it (favicon), use the thickened icon set, where the rays are widened to survive.</p>
        </div>
        <div className="card p-6">
          <p className="kicker text-ink-muted">Avatar & favicon</p>
          <div className="mt-5 flex items-end gap-5">
            <span className="surface-petrol grid place-items-center rounded-full size-24"><LionMark size={62} className="text-gold" /></span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.ico" alt="Favicon" width={32} height={32} className="rounded-sm" />
            <span className="surface-petrol grid place-items-center size-12 rounded-[11px]"><LionMark size={34} className="text-gold" /></span>
          </div>
          <p className="mt-4 text-sm text-ink-muted">Social avatars: centred at 64% so the circle crop never clips a ray. App icon: 80%.</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 grid-cols-2 md:grid-cols-4">
        <Dont label="Gold on off-white: 1.8:1, it vanishes."><span className="bg-background p-4 inline-block"><LionMark size={64} className="text-gold" /></span></Dont>
        <Dont label="Never stretched."><span className="surface-petrol p-4 inline-block"><span className="inline-block scale-x-150"><LionMark size={56} className="text-gold" /></span></span></Dont>
        <Dont label="Never rotated or tilted, even as a sticker."><span className="surface-petrol p-4 inline-block"><span className="inline-block rotate-[18deg]"><LionMark size={60} className="text-gold" /></span></span></Dont>
        <Dont label="No off-palette colours or effects."><span className="bg-[#2b2b6e] p-4 inline-block"><LionMark size={60} className="text-[#ff5fa2]" /></span></Dont>
      </div>
      <Note kind="established">The mark and its gold-on-petrol pairing. Only the source PNG exists in the repo: a vector original is needed for print.</Note>
      <Note kind="proposal">The typeset name beside it (Fraunces, with an italic &ldquo;Casa&rdquo;). It&apos;s typography, not a new logo and can be swapped for an existing wordmark if there is one.</Note>
    </>
  );
}

function Tile({ className, caption, children }: { className: string; caption: string; children: React.ReactNode }) {
  return (
    <figure>
      <div className={`grid place-items-center rounded-md overflow-hidden ${className}`}><div className="relative z-[2]">{children}</div></div>
      <figcaption className="mt-2 text-sm text-ink-muted">{caption}</figcaption>
    </figure>
  );
}

function Dont({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure>
      <div className="relative grid place-items-center rounded-md border border-line bg-surface p-4 h-36">
        {children}
        <svg className="absolute inset-0 size-full" aria-hidden preserveAspectRatio="none" viewBox="0 0 100 100">
          <line x1="8" y1="92" x2="92" y2="8" stroke="#B3261E" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <figcaption className="mt-2 text-xs text-ink-muted">{label}</figcaption>
    </figure>
  );
}

/* 03 ───────────────────────────────────────────────────────────────────── */

const COLOURS: { name: string; token: string; hex: string; role: string; dark?: boolean }[] = [
  { name: "Petrol", token: "petrol", hex: "#014E4C", role: "Trust. Actions, navigation, verification, brand surfaces.", dark: true },
  { name: "Gold", token: "gold", hex: "#FDA52F", role: "Appreciation. Recognition, celebration, the one call-out on petrol." },
  { name: "Off-white", token: "background", hex: "#FAF6EF", role: "The canvas. Uncoated paper." },
  { name: "Ink", token: "ink", hex: "#102624", role: "Text. A green-black, never pure black.", dark: true },
  { name: "Ink muted", token: "ink-muted", hex: "#5B6B69", role: "Secondary text. 5.2:1 on off-white.", dark: true },
  { name: "Petrol tint", token: "petrol-tint", hex: "#E6EFEE", role: "Quiet petrol fields, selected states." },
  { name: "Gold tint", token: "gold-tint", hex: "#FFF1DC", role: "Warm highlights, “maybe” dates." },
  { name: "Line", token: "line", hex: "#DED8CC", role: "Rules and borders: hierarchy without shadows." },
];

function Colour() {
  return (
    <>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
        {COLOURS.map((c) => (
          <div key={c.hex} className="bg-surface">
            <div className={`h-28 sm:h-36 flex items-end p-3 ${c.dark ? "text-white" : "text-ink"}`} style={{ background: c.hex }}>
              <span className="retro text-[1.25rem]">{c.hex}</span>
            </div>
            <div className="p-3">
              <p className="font-semibold text-sm">{c.name} <span className="font-normal text-ink-muted">· --color-{c.token}</span></p>
              <p className="mt-1 text-xs text-ink-muted">{c.role}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="kicker text-ink-muted">A typical screen, by area</p>
          <div className="mt-3 flex h-14 overflow-hidden rounded-sm border border-line text-[0.6875rem] font-medium">
            <div className="bg-background grid place-items-center" style={{ width: "58%" }}>Off-white 58%</div>
            <div className="bg-surface grid place-items-center border-l border-line" style={{ width: "18%" }}>White 18%</div>
            <div className="bg-petrol text-white grid place-items-center" style={{ width: "13%" }}>Petrol</div>
            <div className="bg-ink text-white grid place-items-center" style={{ width: "6%" }}>Ink</div>
            <div className="bg-gold grid place-items-center" style={{ width: "5%" }} title="Gold, 5%" />
          </div>
          <p className="mt-2 text-sm text-ink-muted">Gold stays under ~10%. When everything glows, nothing is appreciated.</p>
        </div>
        <div>
          <p className="kicker text-ink-muted">Contrast, checked (WCAG 2.1)</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {[
              ["#102624", "#FAF6EF", "Ink on off-white", "14.7", true],
              ["#FFFFFF", "#014E4C", "White on petrol", "9.6", true],
              ["#102624", "#FDA52F", "Ink on gold", "8.0", true],
              ["#FDA52F", "#014E4C", "Gold on petrol", "4.8", true],
              ["#5B6B69", "#FAF6EF", "Muted on off-white", "5.2", true],
              ["#FDA52F", "#FAF6EF", "Gold on off-white", "1.8", false],
            ].map(([fg, bg, label, ratio, ok]) => (
              <li key={label as string} className="flex items-center gap-3">
                <span className="grid h-7 w-10 place-items-center rounded-sm border border-line text-xs font-semibold" style={{ background: bg as string, color: fg as string }}>Aa</span>
                <span className="flex-1">{label}</span>
                <span className="tabular-nums text-ink-muted">{ratio}:1</span>
                <span className={`badge ${ok ? "bg-petrol-tint text-petrol-deep" : "bg-[#FBE9E7] text-delete"}`}>{ok ? "AA" : "Never"}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Note kind="established">The eight colours, exactly as briefed. Petrol corrected from #014E4B to #014E4C.</Note>
      <Note kind="proposal">Functional colours stay: red only for errors and deleting, a dark ochre (#9C5F00, 4.8:1) for &ldquo;maybe&rdquo; dates and near misses, purple for the FLINTA marker. None is used decoratively.</Note>
    </>
  );
}

/* 04 ───────────────────────────────────────────────────────────────────── */

function Typography() {
  return (
    <>
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="kicker text-ink-muted">Fraunces · the editorial voice</p>
          <p className="display text-hero mt-4">Find your people. <em>Find your place.</em></p>
          <p className="mt-4 text-sm text-ink-muted max-w-md">
            Hero lines, brand statements, editorial headings. The soft axis is turned up so it feels
            warm rather than bookish; the wonky italic is reserved for the second half of a thought.
          </p>
        </div>
        <div className="grid gap-8 content-start">
          <div>
            <p className="kicker text-ink-muted">Inter · the functional voice</p>
            <p className="mt-3 text-[1.75rem] font-semibold tracking-[-0.02em] leading-tight">Bright room in a shared flat, Neukölln</p>
            <p className="mt-1 text-body text-ink-muted">€640 / month · 1 Mar to 30 Apr · Sleeps 1</p>
          </div>
          <div>
            <p className="kicker text-ink-muted">VT323 · the retro accent</p>
            <p className="retro mt-3 text-[2.5rem] leading-none text-petrol">No. 027 / 100</p>
            <p className="retro mt-1 text-[1.5rem] text-ink-muted">&apos;26 11 21 · loading…</p>
            <p className="mt-2 text-sm text-ink-muted">Dates, numbers, the odd system message. Never body text, navigation, labels or anything you need to read to act.</p>
          </div>
        </div>
      </div>

      <div className="mt-12 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink text-ink-muted">
              <th className="py-2 pr-4 font-medium">Token</th><th className="py-2 pr-4 font-medium">Mobile → desktop</th>
              <th className="py-2 pr-4 font-medium">Face</th><th className="py-2 font-medium">Sample</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["text-hero", "38 → 80px", "Fraunces", <span key="a" className="display text-[2.25rem] leading-none">Good to be home</span>],
              ["text-editorial", "32 → 48px", "Fraunces", <span key="b" className="display text-[1.75rem] leading-none">Everyone verifies</span>],
              ["text-section", "24 → 32px", "Fraunces / Inter", <span key="c" className="text-[1.375rem] font-semibold tracking-tight">When it&apos;s free</span>],
              ["text-title", "16 → 20px", "Inter 600", <span key="d" className="text-title font-semibold">Room in Kreuzberg</span>],
              ["text-body", "15 → 17px", "Inter 400", <span key="e" className="text-body">Say hello to the host directly.</span>],
              ["text-meta", "13px", "Inter 400 to 500", <span key="f" className="text-meta text-ink-muted">Shared 21 Nov · 2.1 km</span>],
              ["text-retro", "18 → 24px", "VT323", <span key="g" className="retro text-retro text-petrol">&apos;26 11 21</span>],
            ].map(([t, size, face, sample]) => (
              <tr key={t as string} className="border-b border-line align-middle">
                <td className="py-3 pr-4 font-mono text-xs">{t}</td>
                <td className="py-3 pr-4 tabular-nums text-ink-muted">{size}</td>
                <td className="py-3 pr-4 text-ink-muted">{face}</td>
                <td className="py-3">{sample}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="established">Fraunces, Inter, VT323. Note: none was loaded in the app before this branch; they are now self-hosted with next/font.</Note>
    </>
  );
}

/* 05 ───────────────────────────────────────────────────────────────────── */

function Rays() {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <figure>
          <div className="surface-petrol grain relative aspect-square overflow-hidden rounded-md">
            <SunRays className="absolute inset-[12%] text-gold" />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Full: the construction. Rarely used whole: that&apos;s the logo&apos;s job.</figcaption>
        </figure>
        <figure>
          <div className="surface-petrol grain relative aspect-square overflow-hidden rounded-md">
            <SunRays className="absolute -left-[55%] -bottom-[55%] w-[150%] text-gold" />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Corner crop: the default for heroes, cards and posts. Sun rising into the frame.</figcaption>
        </figure>
        <figure>
          <div className="bg-background border border-line relative aspect-square overflow-hidden rounded-md">
            <SunRays className="absolute left-1/2 -translate-x-1/2 top-[55%] w-[120%] text-petrol" only={(i) => i <= 5 || i >= 15} />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Partial sunburst: half a mane on the horizon. Section transitions, recognition moments.</figcaption>
        </figure>
        <figure>
          <div className="bg-gold relative aspect-square overflow-hidden rounded-md">
            <SunRays className="absolute -right-[40%] -top-[40%] w-[140%] text-background/55" inner={0.35} />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Tonal, on gold: for celebration only. Off-white rays at half strength.</figcaption>
        </figure>
        <figure>
          <div className="surface-petrol relative aspect-square overflow-hidden rounded-md">
            <RayLines className="absolute -left-1/2 -top-1/2 w-[200%] text-background/20" />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Ray hairlines: four lines per ray, a guilloche for membership cards and print.</figcaption>
        </figure>
        <figure>
          <div className="bg-petrol-tint relative aspect-square overflow-hidden rounded-md grid place-items-center">
            <SunRays className="w-[70%] text-petrol animate-rays" />
          </div>
          <figcaption className="mt-2 text-sm text-ink-muted">Motion: one turn every two minutes. Barely there; still when reduced motion is on.</figcaption>
        </figure>
      </div>
      <Note kind="proposal">The sun-ray device as SimbaCasa&apos;s ownable graphic, generated from the logo&apos;s geometry (src/components/brand/sun-rays.tsx).</Note>
    </>
  );
}

/* 06 ───────────────────────────────────────────────────────────────────── */

function Stickers() {
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <StickerGroup title="1 · Trust" text="Confirms a fact we checked. In the product it shrinks to the clean rosette mark.">
          <Sticker kind="simba-verified" size={150} />
          <div className="flex flex-col gap-2">
            <VerifiedMark />
            <VerifiedMark label="Member" />
            <PledgeMark />
          </div>
        </StickerGroup>
        <StickerGroup title="2 · Recognition" text="Celebrates a contribution. Earned, personal, never ranked.">
          <Sticker kind="first-pride" size={170} />
          <Sticker kind="beginning" size={150} />
        </StickerGroup>
        <StickerGroup title="3 · Editorial" text="Personality. Claims nothing: &ldquo;Fair is fair&rdquo; is never put on a listing.">
          <Sticker kind="fair" size={120} />
          <Sticker kind="home" size={150} />
        </StickerGroup>
      </div>
      <div className="mt-4 surface-petrol grain rounded-md p-8 flex flex-wrap items-center justify-center gap-8">
        <Sticker kind="home" size={160} tilt={-4} />
        <Sticker kind="first-pride" size={180} tilt={5} />
        <Sticker kind="fair" size={120} tilt={-7} />
        <Sticker kind="simba-verified" size={130} tilt={3} />
      </div>
      <p className="mt-2 text-sm text-ink-muted">The white die-cut edge keeps every sticker legible on petrol, photos and paper alike.</p>
      <Note kind="proposal">The sticker family and its three categories.</Note>
    </>
  );
}

function StickerGroup({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="card p-6">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-ink-muted" dangerouslySetInnerHTML={{ __html: text }} />
      <div className="mt-6 flex min-h-44 flex-wrap items-center justify-center gap-6">{children}</div>
    </div>
  );
}

/* 07 ───────────────────────────────────────────────────────────────────── */

function Retro() {
  return (
    <>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <p className="kicker text-ink-muted mb-4">The happy pop-up</p>
          <PopupDemo />
          <p className="mt-4 text-sm text-ink-muted max-w-md">
            Petrol title bar, off-white body, a printed offset edge instead of bevels.
            Used for ID checked, first post published, joining The First Pride. Never for errors.
          </p>
        </div>
        <div className="space-y-10">
          <div>
            <p className="kicker text-ink-muted mb-4">The pixel lion</p>
            <div className="flex flex-wrap items-end gap-6">
              <PixelReplay />
              <PixelLion size={54} className="text-gold" />
              <span className="surface-petrol p-2 rounded-sm"><PixelLion size={27} className="text-gold" /></span>
            </div>
            <p className="mt-3 text-sm text-ink-muted max-w-md">27 × 27, built from the logo&apos;s ray angles. Loading, empty states, the 404, Telegram. Never a character.</p>
          </div>
          <div>
            <p className="kicker text-ink-muted mb-4">Stickers arriving</p>
            <StickerReplay />
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <p className="font-semibold">Where retro is welcome</p>
          <ul className="mt-3 space-y-1.5 text-sm text-ink-muted list-disc pl-5">
            <li>Success: verified, published, welcomed</li>
            <li>Empty and loading states, the 404</li>
            <li>Homepage hero, About, campaign, social</li>
            <li>Membership numbers and date stamps</li>
          </ul>
        </div>
        <div className="card p-6">
          <p className="font-semibold">Where it never goes</p>
          <ul className="mt-3 space-y-1.5 text-sm text-ink-muted list-disc pl-5">
            <li>Errors, rejections, payment failures, security</li>
            <li>Forms, labels, filters, prices</li>
            <li>Behind small text (no grain there either)</li>
            <li>Bevels, blinking, Comic Sans, rainbow anything</li>
          </ul>
        </div>
      </div>
    </>
  );
}

/* 08 ───────────────────────────────────────────────────────────────────── */

function Photography({ homes }: { homes: ShowcaseHome[] }) {
  const shown = homes.flatMap(home => home.coverPhotoKey ? [{ ...home, coverPhotoKey: home.coverPhotoKey }] : []).slice(0, 3);
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {shown.length > 0
          ? shown.map((h, i) => (
              <figure key={h.id}>
                <SnapshotPhoto src={photoUrl(h.coverPhotoKey, 800)} date={h.createdAt}
                               className={`rounded-md ${i === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}`} />
                <figcaption className="mt-2 text-sm"><span className="font-medium">{h.title}</span> <span className="text-ink-muted">· {h.area}</span></figcaption>
              </figure>
            ))
          : [0, 1, 2].map((i) => (
              <PhotoPlaceholder key={i} label="Listing photo" date={Date.UTC(2026, 10, 21 + i)}
                                className={`rounded-md ${i === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}`} />
            ))}
      </div>
      <p className="mt-3 text-sm text-ink-muted">
        {shown.length > 0
          ? "Live: the newest homes on SimbaCasa, as their hosts photographed them. The stamp is the day each was shared."
          : "No database here, so placeholders stand in. On the preview, this row shows the newest real homes."}
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <p className="font-semibold">Look for</p>
          <p className="mt-2 text-sm text-ink-muted">Natural light. Wooden floors, plants, books, a kettle. Shared kitchens. People mid-gesture, not posing. A slightly crooked horizon is fine. A plain affordable room deserves the same care as an Altbau.</p>
        </div>
        <div className="card p-6">
          <p className="font-semibold">Avoid</p>
          <p className="mt-2 text-sm text-ink-muted">Luxury staging. Ultra-wide lenses that make rooms look twice their size. Heavy orange filters. Stock smiles. Anything that looks generated. Retro filters on members&apos; photos: they must stay accurate.</p>
        </div>
      </div>
      <Note kind="proposal">The snapshot stamp (VT323, gold with a faint bloom). Dated by publication, so it never pretends to know when the photo was taken.</Note>
      <Note kind="explore">Campaign and community photography doesn&apos;t exist yet. A first shoot with founding hosts (35mm or a disposable camera) would give the brand layer its own pictures.</Note>
    </>
  );
}

/* 09 ───────────────────────────────────────────────────────────────────── */

function Product({ homes }: { homes: ShowcaseHome[] }) {
  const today = toDayNumber(new Date().toISOString().slice(0, 10));
  const h = homes[0];
  const sample: ResultListing = {
    id: h?.id ?? 0, title: h?.title ?? "Bright room with a balcony, Neukölln", area: h?.area ?? "Neukölln, Berlin",
    description: null, lat: 52.48, lng: 13.43,
    priceNightCents: null, priceWeekCents: null, priceMonthCents: h?.priceMonthCents ?? 64000,
    pricePerNightCents: h?.pricePerNightCents ?? 2133, currency: h?.currency ?? "EUR",
    roomType: h?.roomType ?? "shared", flatmateCount: 2, maxGuests: 1, flintaOnly: false,
    depositCents: 0, anmeldung: true, petsAllowed: false, minNights: 30, maxNights: 120,
    blocks: [{ startDay: today + 20, endDay: today + 80 }], coverPhotoKey: h?.coverPhotoKey ?? null,
    flexibleNights: 0, createdAt: h?.createdAt ?? Date.now() - 86400000 * 3,
  };

  return (
    <div className="space-y-14">
      <Block title="Buttons" note="Petrol leads. Gold only on petrol or for gratitude. Tertiary is a printed underline.">
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary">Find a home</button>
          <button className="btn btn-secondary">Share a home</button>
          <button className="btn-tertiary">How verification works</button>
          <button className="btn btn-primary" disabled>Disabled</button>
          <button className="btn btn-danger">Delete</button>
        </div>
        <div className="mt-4 surface-petrol on-petrol rounded-md p-5 flex flex-wrap gap-3">
          <button className="btn btn-gold">Post</button>
          <button className="btn btn-ghost-light">Read the story</button>
        </div>
      </Block>

      <Block title="Fields, search, tabs and filters" note="Labels in Inter, always visible. 16px input text, 44px height, petrol focus ring.">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="bl-name">Your name</label>
              <input id="bl-name" className="field" defaultValue="Leyla" />
            </div>
            <div>
              <label className="label" htmlFor="bl-intro">Introduce yourself</label>
              <textarea id="bl-intro" className="field" rows={2} placeholder="A few lines: who you are, why Berlin, what home means to you." />
            </div>
            <div className="relative">
              <label className="sr-only" htmlFor="bl-search">Search</label>
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" width={16} height={16} viewBox="0 0 16 16" aria-hidden>
                <circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input id="bl-search" className="field pl-9" placeholder="Neighbourhood, U-Bahn station, city" />
            </div>
          </div>
          <ControlsDemo />
        </div>
      </Block>

      <Block title="Offers and searches, side by side" note="Equal visual status: the same frame, picture slot, type sizes and verification mark. Only the label and the picture differ: a home, or a person.">
        <div className="grid gap-4">
          <ListingCard listing={sample} checkIn={today + 25} checkOut={today + 70} />
          <HomeSearchCard member={{ name: "Leyla", image: null, idChecked: true }} city="Berlin"
            checkIn={today + 25} checkOut={today + 115} guests={1} roomLabel="Room in a shared home"
            budget="€700 / month" note="Cellist, moving from Lisbon for an orchestra job. Quiet, tidy, cooks too much."
            areas={["Neukölln", "Kreuzberg"]} needs={["Needs Anmeldung"]} />
        </div>
        <Note kind="explore">Searches are private to their author today; hosts can&apos;t browse them. Making them visible to members is a product and privacy decision, so this card is used only where searches already appear (My Posts).</Note>
      </Block>

      <Block title="Members and verification" note="One member identity for everyone. Verification marks are small and factual.">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5 flex items-center gap-4">
            <Avatar name="Leyla" image={null} size={56} />
            <div className="min-w-0">
              <p className="font-semibold">Leyla</p>
              <p className="text-sm text-ink-muted">Member since November 2026</p>
              <div className="mt-1.5 flex flex-wrap gap-3"><VerifiedMark /><VerifiedMark label="Approved member" /></div>
            </div>
          </div>
          <div className="card p-5">
            <p className="text-sm font-medium">Identity verification ≠ community approval</p>
            <p className="mt-1 text-sm text-ink-muted">
              <b className="font-medium text-ink">Approved member</b>: an admin let you into the community.{" "}
              <b className="font-medium text-ink">ID checked</b>: an admin compared your ID with a selfie, needed before you publish.
              Neither says anything about how someone will behave and we never imply it does.
            </p>
          </div>
        </div>
      </Block>

      <Block title="Membership" note="Pay what you want, from €10. Same membership for everyone; the amount appears nowhere on a profile.">
        <div className="card p-6 max-w-2xl">
          <p className="display text-[1.75rem] leading-tight">A little from everyone. <em>A better place for all.</em></p>
          <p className="mt-2 text-sm text-ink-muted">One community. One membership. Choose what feels right for you.</p>
          <div className="mt-5"><MembershipPicker /></div>
        </div>
        <p className="mt-3 text-sm"><Link href="/membership" className="link">See the full membership page →</Link></p>
      </Block>

      <Block title="Notifications" note="Plain and serious for problems. Only good news gets warmth.">
        <div className="grid gap-3 md:grid-cols-3">
          <Notice tone="info" title="Your search is live.">Hosts in Berlin can now find you.</Notice>
          <Notice tone="success" title="Saved.">Your profile is up to date.</Notice>
          <Notice tone="error" title="That photo didn't upload.">Check your connection and try again. Nothing was lost.</Notice>
        </div>
      </Block>

      <Block title="Empty, loading and success" note="Brand layer B lives here: a little character, never at the expense of the next step.">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="card p-8 text-center">
            <PixelLion size={54} className="mx-auto text-petrol/80" />
            <p className="display mt-4 text-[1.5rem]">Nothing here just yet.</p>
            <p className="mt-1 text-sm text-ink-muted">Try other dates, or post what you&apos;re looking for.</p>
          </div>
          <div className="card p-8 text-center grid place-items-center">
            <div>
              <PixelLion size={54} reveal className="mx-auto text-gold" />
              <p className="retro mt-4 text-[1.375rem] text-petrol">loading homes…</p>
            </div>
          </div>
          <div className="card p-8 text-center relative overflow-hidden">
            <SunRays className="absolute left-1/2 -translate-x-1/2 -bottom-[105%] w-[110%] text-gold/45" only={(i) => i <= 5 || i >= 15} />
            <p className="display relative text-[1.5rem]">Good to have you here.</p>
            <p className="relative mt-1 text-sm text-ink-muted">Your request is in. An admin will look at it soon.</p>
          </div>
        </div>
      </Block>

      <Block title="Modal" note="Functional modals stay quiet: white, a hairline, no title bar.">
        <div className="relative rounded-md bg-ink/50 p-6 sm:p-10">
          <div role="dialog" aria-label="Mark as taken" className="mx-auto max-w-sm rounded-md bg-surface p-6 border border-line">
            <p className="font-semibold text-title">Mark this place as taken?</p>
            <p className="mt-1.5 text-sm text-ink-muted">It will stay visible to people who saved it, marked as taken.</p>
            <div className="mt-5 btn-row">
              <button className="btn btn-secondary">Cancel</button>
              <button className="btn btn-primary">Mark as taken</button>
            </div>
          </div>
        </div>
      </Block>
    </div>
  );
}

function Block({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
      <div>
        <p className="font-semibold text-title">{title}</p>
        <p className="mt-1.5 text-sm text-ink-muted">{note}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Notice({ tone, title, children }: { tone: "info" | "success" | "error"; title: string; children: React.ReactNode }) {
  const cls = {
    info: "border-petrol bg-petrol-tint",
    success: "border-petrol bg-surface",
    error: "border-delete bg-[#FBE9E7]",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-md border-l-[3px] border p-4 ${cls}`}>
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-0.5 text-sm text-ink-muted">{children}</p>
    </div>
  );
}

/* 10 ───────────────────────────────────────────────────────────────────── */

function Pride() {
  return (
    <>
      <div className="surface-petrol grain on-petrol relative overflow-hidden rounded-md">
        <SunRays className="absolute -left-[12%] -bottom-[85%] w-[60%] text-gold/90" />
        <div className="relative z-[2] grid gap-10 p-8 pb-16 sm:p-12 sm:pb-20 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="retro text-retro text-gold">001 to 100</p>
            <p className="display text-editorial mt-3 text-background max-w-[14ch]">100 hosts. <em>One new beginning.</em></p>
            <p className="mt-4 max-w-md text-background/85">The first hundred hosts get three months free and become The First Pride: the people who opened their doors before anyone else did.</p>
          </div>
          <div className="relative w-full max-w-[380px] lg:w-[380px]">
            <FirstPrideCard number={27} name="Jonas Weber" />
            <div className="absolute -bottom-12 -left-10 hidden sm:block"><Sticker kind="beginning" size={140} /></div>
          </div>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[1, 12, 64, 100].map((n) => <FirstPrideCard key={n} number={n} />)}
      </div>
      <Note kind="proposal">Numbered cards (001 to 100), the founding sticker and permanent recognition. Nothing in the data marks founding hosts yet; eligibility and benefits need approval before they&apos;re built.</Note>
    </>
  );
}

/* 11 ───────────────────────────────────────────────────────────────────── */

function Social({ homes }: { homes: ShowcaseHome[] }) {
  const h = homes[1] ?? homes[0];
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* The Simba Way */}
        <SocialTile label="The Simba Way" format="Instagram · 1:1">
          <div className="surface-petrol grain relative size-full overflow-hidden p-[8%] flex flex-col justify-between">
            <SunRays className="absolute -right-[28%] -top-[28%] w-[62%] text-gold" />
            <span className="relative z-[2] text-[0.5625rem] font-semibold tracking-[0.24em] text-background/80">THE SIMBA WAY · 03</span>
            <p className="relative z-[2] display text-[1.5rem] leading-[1.05] text-background max-w-[88%]">Fair is fair. <em>Rent shouldn&apos;t be a business plan.</em></p>
            <LionMark size={20} className="relative z-[2] text-gold" />
          </div>
        </SocialTile>

        {/* Homes of Berlin */}
        <SocialTile label="Homes of Berlin" format="Instagram · 1:1">
          <div className="relative size-full bg-background p-[6%] flex flex-col">
            {h?.coverPhotoKey ? (
              <SnapshotPhoto src={photoUrl(h.coverPhotoKey, 800)} date={h.createdAt} className="flex-1 rounded-sm" />
            ) : (
              <PhotoPlaceholder label="Host's photo" date={Date.UTC(2026, 10, 21)} className="flex-1 rounded-sm" />
            )}
            <div className="mt-[5%] flex items-end justify-between gap-2">
              <p className="display text-[1.125rem] leading-tight">{h ? h.area : "Neukölln"}, <em>with Mira.</em></p>
              <span className="text-[0.5rem] font-semibold tracking-[0.2em] text-petrol shrink-0">HOMES OF BERLIN</span>
            </div>
          </div>
        </SocialTile>

        {/* Community Notes */}
        <SocialTile label="Community Notes" format="Telegram · 1:1">
          <div className="relative size-full bg-petrol-tint p-[8%] grid place-items-center">
            <div className="absolute inset-0 halftone text-petrol opacity-[0.08]" />
            <div className="relative w-full scale-[0.82] origin-center">
              <HappyPopup title="community notes" heading={<>1,000 members <em>verified.</em></>} animate={false}>
                Thank you for checking in. It makes this place what it is.
              </HappyPopup>
            </div>
          </div>
        </SocialTile>

        {/* People of the Pride */}
        <SocialTile label="People of the Pride" format="Story · 9:16" tall>
          <div className="surface-petrol grain relative size-full overflow-hidden p-[9%] flex flex-col">
            <SunRays className="absolute -right-[45%] -top-[12%] w-[120%] text-gold/85" />
            <span className="relative z-[2] text-[0.5625rem] font-semibold tracking-[0.24em] text-background/80">PEOPLE OF THE PRIDE</span>
            <div className="relative z-[2] mt-auto">
              <Sticker kind="first-pride" number="012" size={140} />
              <p className="display mt-4 text-[1.5rem] leading-[1.05] text-background">&ldquo;I had a spare room and a lot of luck. <em>Seemed fair to share both.</em>&rdquo;</p>
              <p className="mt-2 text-xs text-background/80">Aylin, host in Wedding</p>
            </div>
          </div>
        </SocialTile>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-[2fr_1fr]">
        <SocialTile label="Campaign banner" format="Telegram header · 3:1" wide>
          <div className="surface-petrol grain relative size-full overflow-hidden flex items-center px-[5%]">
            <SunRays className="absolute right-[-6%] top-1/2 -translate-y-1/2 w-[42%] text-gold" />
            <p className="relative z-[2] display text-[clamp(1.25rem,3vw,2.25rem)] leading-[1.05] text-background max-w-[60%]">Every home has a <em>beginning.</em></p>
          </div>
        </SocialTile>
        <SocialTile label="Shareable recognition card" format="1.91:1 link preview" wide>
          <div className="bg-background size-full grid place-items-center p-[4%]">
            <FirstPrideCard number={64} className="max-w-[260px]" />
          </div>
        </SocialTile>
      </div>
      <Note kind="proposal">Four formats, one kit: logo, two typefaces plus VT323, the rays, stickers and the pop-up. No sub-brand logos.</Note>
    </>
  );
}

function SocialTile({ label, format, children, tall, wide }: { label: string; format: string; children: React.ReactNode; tall?: boolean; wide?: boolean }) {
  return (
    <figure className={tall ? "row-span-2" : ""}>
      <div className={`overflow-hidden rounded-sm border border-line ${tall ? "aspect-[9/16]" : wide ? "aspect-[2.4/1]" : "aspect-square"}`}>{children}</div>
      <figcaption className="mt-2 flex justify-between gap-3 text-sm"><span className="font-medium">{label}</span><span className="text-ink-muted">{format}</span></figcaption>
    </figure>
  );
}

/* 12 ───────────────────────────────────────────────────────────────────── */

function Alternatives() {
  return (
    <div className="grid gap-10">
      <AltPair title="Header" a="Petrol bar (implemented): the logo's own field, strongest recognition." b="Off-white bar with a petrol mark: calmer, more editorial, lets heroes carry the petrol.">
        <div className="surface-petrol h-14 px-4 flex items-center justify-between rounded-sm">
          <span className="flex items-center gap-2"><LionMark size={26} className="text-gold" /><span className="display text-background text-lg">Simba<em>Casa</em></span></span>
          <span className="btn btn-gold min-h-0 py-1.5 text-sm">Post</span>
        </div>
        <div className="bg-background border border-line h-14 px-4 flex items-center justify-between rounded-sm">
          <span className="flex items-center gap-2"><LionMark size={26} className="text-petrol" /><span className="display text-ink text-lg">Simba<em>Casa</em></span></span>
          <span className="btn btn-primary min-h-0 py-1.5 text-sm">Post</span>
        </div>
      </AltPair>

      <AltPair title="Date stamp" a="Gold with a faint orange bloom (implemented): reads like a real film imprint." b="Flat gold, no bloom: cleaner, less nostalgic.">
        <PhotoPlaceholder label="" className="h-40 rounded-sm" date={Date.UTC(2026, 10, 21)} />
        <div className="relative h-40 rounded-sm overflow-hidden bg-petrol-tint">
          <span className="retro absolute right-3 bottom-2.5 text-retro text-gold">&apos;26 11 21</span>
        </div>
      </AltPair>

      <AltPair title="Verification mark" a="Rosette with a check (implemented): echoes the rays at 16px." b="Small lion in a petrol square: more branded, but uses the logo as an icon, which dilutes it.">
        <div className="card h-24 grid place-items-center"><VerifiedMark /></div>
        <div className="card h-24 grid place-items-center">
          <span className="inline-flex items-center gap-1.5 text-petrol text-xs font-medium">
            <span className="surface-petrol grid place-items-center size-4 rounded-[3px]"><LionMark size={12} className="text-gold" /></span>ID checked
          </span>
        </div>
      </AltPair>

      <AltPair title="Hero composition" a="Petrol field, cropped sun, real home photos as snapshots (implemented on the homepage)." b="Off-white field, oversized Fraunces, one sticker, no photo: more magazine, less warmth.">
        <div className="surface-petrol grain relative h-48 overflow-hidden rounded-sm p-5">
          <SunRays className="absolute -right-[14%] -top-[70%] w-[55%] text-gold" />
          <p className="relative z-[2] display text-[1.75rem] leading-none text-background max-w-[10ch]">Find your people. <em>Find your place.</em></p>
          <PhotoPlaceholder label="" className="absolute z-[2] right-8 bottom-5 h-20 w-28 rounded-sm rotate-[-3deg] border-4 border-white" />
        </div>
        <div className="bg-background border border-line relative h-48 overflow-hidden rounded-sm p-5">
          <p className="display text-[2.25rem] leading-[0.95] text-ink max-w-[10ch]">Find your people. <em className="text-petrol">Find your place.</em></p>
          <Sticker kind="home" size={110} className="absolute right-5 bottom-4" />
        </div>
      </AltPair>
    </div>
  );
}

function AltPair({ title, a, b, children }: { title: string; a: string; b: string; children: [React.ReactNode, React.ReactNode] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_1fr_1fr]">
      <p className="font-semibold text-title">{title}</p>
      <figure>{children[0]}<figcaption className="mt-2 text-sm text-ink-muted"><b className="font-semibold text-ink">A.</b> {a}</figcaption></figure>
      <figure>{children[1]}<figcaption className="mt-2 text-sm text-ink-muted"><b className="font-semibold text-ink">B.</b> {b}</figcaption></figure>
    </div>
  );
}

/* 13 ───────────────────────────────────────────────────────────────────── */

function Open() {
  const items: [string, string][] = [
    ["A vector logo", "Only a PNG exists. Monochrome and print need the original SVG or AI file."],
    ["Membership payments", "The picker is designed; there is no payment provider, table or renewal logic yet."],
    ["The First Pride in data", "Who counts as one of the first 100 hosts, numbering and what the recognition means long-term."],
    ["Searches visible to hosts", "The brief asks for hosts to discover people looking. Today searches are private. Needs a privacy decision."],
    ["Fair-price reports", "“Does this price seem unfair?” uses the existing report flow. A dedicated report reason could help moderation."],
    ["Photography", "A small shoot with real founding hosts, so campaign and About pages stop relying on listing photos."],
    ["Rewards", "Simba Rewards / Credits: gold is reserved for it. No design beyond that until the programme is defined."],
  ];
  return (
    <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {items.map(([t, d]) => (
        <div key={t} className="border-t border-line pt-3">
          <dt className="font-semibold">{t}</dt>
          <dd className="mt-1 text-sm text-ink-muted">{d}</dd>
        </div>
      ))}
    </dl>
  );
}

