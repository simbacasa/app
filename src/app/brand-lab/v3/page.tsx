import Link from "next/link";
import type { Metadata } from "next";
import { toDayNumber } from "@/lib/dates";
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PixelLion } from "@/components/brand/pixel-lion";
import { DateStamp } from "@/components/brand/snapshot";
import { Sticker } from "@/components/brand/sticker";
import { VerifiedMark } from "@/components/brand/trust";
import { HomeSearchCard } from "@/components/home-search-card";
import { PostKind } from "@/components/post-kind";
import {
  Print, SAMPLES, TapeLabel, Swash, GoldSeal, PaperNote, RetroDialog, RetroButton, SampleSlip, Tape,
  TrustRow, Icon, Arrow, type IconName,
} from "@/components/v3/kit";
import { Noticeboard, DEMO_POSTS, EmptyOffers, AboutWindow } from "@/components/v3/noticeboard";
import { PrideTicket, PridePass } from "@/components/v3/pride";
import { SocialSetV3, SocialVariationsV31 } from "@/components/v3/social";

export const metadata: Metadata = {
  title: "Brand Lab · V3 · SimbaCasa",
  robots: { index: false, follow: false },
};

/*
 * Brand Lab V3: the approved direction, consolidated. Iterations 01 and 02
 * stay at /brand-lab and /brand-lab/02 for comparison. Everything sample on
 * this page says so; nothing here changes the live product.
 */
export default function BrandLabV3() {
  return (
    <div className="pb-20">
      <Cover />

      <Section n="01" id="references" title="The approved references" intro="Art direction, not pixel specs. They're generated mockups: we follow composition, type, hierarchy and colour, but never crop them for production or trace the lion from them.">
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <Ref src="/brand-lab/v3/desktop-reference.jpg" label="Desktop reference" w={1400} h={933} />
          <Ref src="/brand-lab/v3/mobile-reference.jpg" label="Mobile reference" w={933} h={1400} />
        </div>
        <ul className="mt-8 grid gap-3 text-[0.9375rem] text-ink-muted sm:grid-cols-2">
          {[
            "“REG. NO.” on the board became a date-based ISSUE: there is no registration number to show.",
            "“Fair prices” in the trust row reads “Fair-price pledge”: a pledge and reporting, not a guarantee.",
            "The mobile retro dialog isn't on the live homepage. It appears after a real success (ID verified).",
            "The live board shows real homes only. Searches are private, so that side invites you to post one.",
            "The live hero hides the heart and sample cards: those appear only in the demo below.",
            "The lion is the supplied original, unchanged. The mockups' version is an approximation.",
          ].map((t) => <li key={t} className="flex gap-2.5"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold" />{t}</li>)}
        </ul>
      </Section>

      <Section n="02" id="basics" title="Palette and type" intro="Fixed values, unchanged. Gold is never text on white or off-white.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Petrol", "#014E4C", "bg-petrol text-background"], ["Gold", "#FDA52F", "bg-gold text-ink"],
            ["Off-white", "#FAF6EF", "bg-background text-ink border border-line"], ["Ink", "#102624", "bg-ink text-background"],
            ["Ink muted", "#5B6B69", "bg-ink-muted text-background"], ["Petrol tint", "#E6EFEE", "bg-petrol-tint text-ink"],
            ["Gold tint", "#FFF1DC", "bg-gold-tint text-ink"], ["Line", "#DED8CC", "bg-line text-ink"],
          ].map(([n, hex, cls]) => (
            <div key={n} className={`rounded-md p-4 ${cls}`}>
              <p className="font-semibold">{n}</p><p className="retro mt-6 text-[1.25rem]">{hex}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          <div><p className="v3-hero-title !whitespace-normal !text-[3.25rem]">Fraunces <span className="italic">760</span></p><p className="mt-2 text-sm text-ink-muted">Headlines. Bold, soft, a little wonky in italic. One voice: no “regular sentence plus italic sentence” formula.</p></div>
          <div><p className="text-[2.5rem] font-[650] leading-tight tracking-[-0.02em]">Inter 650</p><p className="mt-2 text-sm text-ink-muted">Body, interface, buttons. The product core is all Inter.</p></div>
          <div><p className="retro text-[3rem] leading-none">VT323 &apos;26 12 06</p><p className="mt-2 text-sm text-ink-muted">Dates, serials, tape labels and small retro accents. Never body text.</p></div>
        </div>
      </Section>

      <Section n="03" id="home" title="Homepage and noticeboard" intro="The live homepage is at /. Below, the board as it looks with sample posts on both sides. On the live site, the searches side is an invitation, because searches are private.">
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="v3-action v3-action-petrol !min-h-12 !text-[1rem]">Open the homepage <Arrow className="v3-action-arrow !size-5" /></Link>
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_15rem]">
          <Noticeboard homes={[]} demo={DEMO_POSTS} />
          <div className="hidden lg:block"><AboutWindow className="mt-8" /></div>
        </div>
        <p className="mt-3 text-sm text-ink-muted">Demo only: sample photos and made-up posts, labelled SAMPLE. Showing searches to hosts is an open decision.</p>
      </Section>

      <Section n="04" id="cards" title="Offer and search cards" intro="Quieter than the brand layer: a white print edge on the photo, an OFFER or SEARCH chip in the same place and the verified mark only when it's true.">
        <div className="grid gap-6 lg:grid-cols-2">
          <SampleOfferCard />
          <HomeSearchCard
            member={{ name: "Sample member", image: SAMPLES.portraitStreet.src, idChecked: true }}
            city="Berlin" checkIn={toDayNumber("2027-03-01")} checkOut={toDayNumber("2027-06-01")} guests={1}
            roomLabel="A room" budget="€650 / month" note="Quiet, tidy, cooks too much. Looking for a WG that eats together sometimes."
            areas={["Neukölln", "Kreuzberg"]} needs={["Anmeldung"]} />
        </div>
        <p className="mt-3 text-sm text-ink-muted">Sample content. The offer card mirrors the real ListingCard layout.</p>
      </Section>

      <Section n="05" id="profiles" title="Member profiles" intro="One profile for hosts and seekers. Quiet on purpose: a print-edged portrait, the date they joined and checks only when they're true.">
        <div className="v3-board relative max-w-2xl overflow-hidden rounded-md px-5 py-7 sm:px-8 sm:py-9">
          <div className="relative flex items-center gap-5 sm:gap-7">
            <div className="relative shrink-0">
              <div className="v3-print relative rotate-[-2deg] p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={SAMPLES.portraitStreet.src} alt={SAMPLES.portraitStreet.alt} className="size-24 object-cover" />
              </div>
            </div>
            <div className="min-w-0">
              <p className="retro text-[1.125rem] leading-none text-petrol">MEMBER SINCE NOV 2026</p>
              <p className="v3-title mt-2 text-[2.25rem]">Sample Member</p>
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1"><VerifiedMark label="Approved member" /><VerifiedMark /></div>
            </div>
          </div>
          <SampleSlip className="right-4 top-4">Sample</SampleSlip>
        </div>
      </Section>

      <Section n="06" id="stickers" title="Stickers, stamps and graphic assets" intro="Editorial stickers carry no trust claim. The trust mark appears only next to a real check. Two or three devices per composition, never all.">
        <div className="flex flex-wrap items-center gap-10 rounded-md bg-surface p-8">
          <GoldSeal size={140} />
          <Sticker kind="simba-verified" size={130} />
          <Sticker kind="fair" size={130} />
          <Sticker kind="home" size={130} />
          <Sticker kind="beginning" size={130} />
          <Sticker kind="first-pride" size={130} />
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Asset label="Tape label"><TapeLabel>Homes available</TapeLabel></Asset>
          <Asset label="Paper note"><PaperNote>Berlin <span aria-hidden>♡</span></PaperNote></Asset>
          <Asset label="Date stamp (day shared)"><span className="relative inline-block bg-ink px-4 py-3"><DateStamp date={new Date("2026-11-21T12:00:00Z")} className="!text-[1.5rem]" /></span></Asset>
          <Asset label="Swash"><span className="v3-title relative inline-block text-[2.75rem]">place.<Swash /></span></Asset>
          <Asset label="Tape and sample slip"><span className="relative inline-block h-20 w-40 bg-petrol-tint"><Tape className="-top-3 left-6 -rotate-6" /><SampleSlip className="-bottom-2 left-3" /></span></Asset>
          <Asset label="Trust mark (real checks only)"><VerifiedMark /></Asset>
          <Asset label="Icons">
            <span className="flex flex-wrap gap-3 text-petrol">{(["verified", "fair", "people", "room", "person", "calendar", "heart", "pin", "euro"] as IconName[]).map((n) => <Icon key={n} name={n} className="size-7" />)}</span>
          </Asset>
          <Asset label="Sun rays: cropped, hairline, radial">
            <span className="flex items-center gap-4"><SunRays className="w-16 text-gold" /><RayLines className="w-20 text-petrol/40" /><LionMark size={40} className="text-petrol" /></span>
          </Asset>
        </div>
        <TrustRow className="mt-8" />
      </Section>

      <Section n="07" id="states" title="Empty, loading and success states" intro="The pixel lion for empty, loading and 404. The retro dialog only after a real success. Errors stay plain and serious.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Asset label="Empty: the board before its first homes"><div className="w-full"><EmptyOffers /></div></Asset>
          <Asset label="Loading (respects reduced motion)">
            <div className="grid place-items-center py-4 text-center"><PixelLion size={56} reveal className="text-gold" /><p className="retro mt-3 text-[1.25rem] text-petrol">LOADING…</p></div>
          </Asset>
          <Asset label="Success: after an ID check is approved">
            <RetroDialog title="SimbaCasa.exe · ID check" className="w-full max-w-md" action={<RetroButton>Make yourself at home</RetroButton>}>
              <p className="display text-[1.75rem] font-[700] leading-tight">You&apos;re in.</p>
              <p className="mt-1">Welcome to the pride. Your identity has been verified: you can publish homes and searches now.</p>
            </RetroDialog>
          </Asset>
          <Asset label="Error: plain, no retro">
            <p role="note" className="w-full rounded-md border border-line-strong border-l-[3px] border-l-delete bg-surface p-4 text-sm text-ink">
              The admins couldn&apos;t confirm your ID from the last photos. You can send new ones.
            </p>
          </Asset>
          <Asset label="404">
            <div className="py-2 text-center"><PixelLion size={48} className="mx-auto text-gold" /><p className="retro mt-3 text-petrol">ERROR 404 · PAGE NOT FOUND</p><p className="v3-title mt-1 text-[1.75rem]">Wrong door. It happens.</p></div>
          </Asset>
        </div>
      </Section>

      <Section n="08" id="pride" title="The First Pride" intro="A petrol ticket with a gold stub. On live pages the stub reads 001 to 100 EDITION: no invented serials. Since V3.2 the numbered grid and the pass live only here, as proposals, until their mechanics are approved.">
        <div className="grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div className="grid gap-8">
            <PrideTicket />
            <PrideTicket number={27} name="Sample Host" sample />
          </div>
          <PridePass number={27} name="Sample Host" since="Nov 2026" photo={SAMPLES.portraitStreet} className="mx-auto rotate-[-2deg]" />
        </div>

        {/* Moved here from /first-pride in V3.2: proposal only. */}
        <div className="mt-12 v3-board relative rounded-md px-4 pt-12 pb-8 sm:px-8">
          <TapeLabel as="h3" className="absolute -top-4 left-5 sm:left-8">One hundred places</TapeLabel>
          <p className="retro text-[1.125rem] text-petrol">PROPOSAL · PENDING APPROVAL · NOT ON THE LIVE PAGE</p>
          <p className="mt-2 max-w-lg text-[0.9375rem] text-ink-muted">
            Each founding host would get their own number, printed on their
            ticket. Eligibility, numbering and the pass are still to be decided.
          </p>
          <ol className="mt-6 grid grid-cols-5 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-10" aria-label="Numbers 001 to 100, none claimed">
            {Array.from({ length: 100 }, (_, i) => (
              <li key={i} className="retro grid aspect-[1.4/1] place-items-center bg-[#fffdf8] text-[1.125rem] text-ink-muted sm:aspect-[1.8/1] sm:text-[1.25rem]">
                {String(i + 1).padStart(3, "0")}
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section n="09" id="social" title="Social templates" intro="Six related formats, not one layout repeated, plus V3.1 variations. Placeholder names and sample photos only. Rays appear in two of ten.">
        <SocialSetV3 />
        <h3 className="mt-14 text-[1.25rem] font-semibold">V3.1: full-bleed photography and minimal off-white</h3>
        <p className="mt-1 max-w-2xl text-[0.9375rem] text-ink-muted">Quieter companions to the six formats: the photograph carries the post, or the words do. No sun rays.</p>
        <div className="mt-6"><SocialVariationsV31 /></div>
      </Section>

      <Section n="10" id="open" title="Still to decide" intro="Kept apart from styling. None of these is implemented.">
        <ul className="grid gap-3 text-[0.9375rem] sm:grid-cols-2">
          {[
            "Search visibility: whether hosts may browse searches (today they're private).",
            "Payment provider and renewal for the pay-what-you-want membership.",
            "First Pride eligibility, numbering and lasting recognition (the pass).",
            "How fair-price reports are handled.",
            "Final photography of real members, with consent.",
            "A vector master of the lion (only a PNG exists).",
          ].map((t) => <li key={t} className="v3-board-card rounded-sm p-4">{t}</li>)}
        </ul>
      </Section>
    </div>
  );
}

function Cover() {
  return (
    <section className="v3-petrol on-petrol relative isolate overflow-hidden">
      <RayLines className="pointer-events-none absolute -right-1/4 top-1/2 -z-10 w-[110%] -translate-y-1/2 text-background/[0.07]" />
      <div className="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20">
        <p className="retro text-[1.25rem] tracking-[0.08em] text-gold">BRAND LAB <span className="mx-1.5">/</span> V3 <span className="mx-1.5">/</span> APPROVED DIRECTION</p>
        <h1 className="v3-hero-title mt-4 !whitespace-normal text-background">Warm Web, <span className="relative inline-block italic text-gold">approved.<Swash /></span></h1>
        <p className="mt-6 max-w-[46ch] text-[1.0625rem] leading-relaxed text-background/85">
          Analogue soul, digital community. Everything V3 adds, in one place:
          the references, the system, the pages, the states, the campaign and
          the social set.
        </p>
        <nav aria-label="Sections" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[0.9375rem] text-background/85">
          {[["references", "References"], ["basics", "Palette and type"], ["home", "Homepage"], ["cards", "Cards"], ["profiles", "Profiles"], ["stickers", "Stickers"], ["states", "States"], ["pride", "First Pride"], ["social", "Social"], ["open", "Open decisions"]].map(([id, l]) => (
            <a key={id} href={`#${id}`} className="underline-offset-4 hover:underline">{l}</a>
          ))}
        </nav>
        <p className="mt-8 text-sm text-background/70">
          Earlier rounds, for comparison: <Link href="/brand-lab" className="underline underline-offset-2">Iteration 01</Link> · <Link href="/brand-lab/02" className="underline underline-offset-2">Iteration 02</Link>
        </p>
      </div>
    </section>
  );
}

function Section({ n, id, title, intro, children }: { n: string; id: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-7xl scroll-mt-6 px-4 pt-20 sm:px-6 sm:pt-24">
      <div className="border-t-2 border-ink pt-6">
        <p className="retro text-[1.5rem] leading-none text-petrol">{n}</p>
        <h2 className="v3-title mt-2 text-[clamp(1.875rem,1.4rem+2vw,2.75rem)]">{title}</h2>
        <p className="mt-3 max-w-2xl text-[1rem] leading-relaxed text-ink-muted">{intro}</p>
      </div>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Ref({ src, label, w, h }: { src: string; label: string; w: number; h: number }) {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`${label}: generated mockup of the V3 direction`} width={w} height={h} loading="lazy" className="h-auto w-full rounded-md border border-line" />
      <figcaption className="mt-2 text-sm text-ink-muted">{label}. Generated concept, not documentary photography.</figcaption>
    </figure>
  );
}

function Asset({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-md border border-line bg-surface p-5">
      <div className="flex min-h-24 flex-1 items-center">{children}</div>
      <p className="mt-4 text-[0.8125rem] text-ink-muted">{label}</p>
    </div>
  );
}

/** Mirrors ListingCard's layout with sample content (no database here). */
function SampleOfferCard() {
  return (
    <article className="card overflow-hidden">
      <div className="block sm:flex sm:gap-5 sm:p-3">
        <div className="v3-thumb relative aspect-[3/2] w-full shrink-0 overflow-hidden border-b border-line sm:aspect-[4/3] sm:w-44 sm:rounded-md sm:border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLES.windowLight.src} alt={SAMPLES.windowLight.alt} className="size-full object-cover" />
          <DateStamp date={new Date("2026-11-21T12:00:00Z")} className="absolute right-2.5 bottom-2 sm:text-[1.125rem]" />
        </div>
        <div className="min-w-0 flex-1 p-4 sm:p-0 sm:pt-1 sm:pr-2">
          <PostKind kind="offer" />
          <div className="mt-1.5 flex items-start justify-between gap-3">
            <h3 className="text-title font-semibold tracking-[-0.01em]">Room in a 3-person WG, Neukölln</h3>
            <span className="shrink-0 whitespace-nowrap text-title">€620<span className="text-sm text-ink-muted"> / month</span></span>
          </div>
          <p className="mt-1 text-sm font-medium text-petrol">Available 1 Mar to 31 May 2027 · 91 nights</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="badge border border-line bg-paper text-ink-muted">Private room</span>
            <span className="badge bg-petrol-tint text-petrol-deep">Anmeldung possible</span>
          </div>
          <p className="mt-3 text-xs text-ink-muted">Sample listing, not a real home.</p>
        </div>
      </div>
    </article>
  );
}
