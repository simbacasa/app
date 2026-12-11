import { explorePublishingCopy } from "@/lib/explore-copy";
import Link from "next/link";
import type { Metadata } from "next";
import { SAMPLES } from "@/components/v3/kit";
import { PrideTicket } from "@/components/v3/pride";
import { SocialPhotoStory, SocialPhotoLine, SocialMinimalStatement, SocialMinimalPledge, SocialBoard, SocialAnnouncement } from "@/components/v3/social";
import { LionSeal } from "@/components/v6/lion-seal";
import { Moment } from "@/components/v6/moment";
import { VerifiedMark } from "@/components/brand/trust";

export const metadata: Metadata = {
  title: "Brand Lab · V6 · SimbaCasa",
  robots: { index: false, follow: false },
};

/*
 * Brand Lab V6, "The Neighbourhood Edit": the approved direction. Earlier
 * iterations stay archived at /brand-lab, /brand-lab/02 and /brand-lab/v3.
 * Every sample here says so; nothing on this page changes the live product.
 */
export default function BrandLabV6() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-10 lg:px-6">
      <header className="pt-6 lg:pt-14">
        <p className="v6-edition">Brand Lab · V6 · Approved direction</p>
        <h1 className="v6-display mt-4 max-w-[16ch] text-petrol">The Neighbourhood Edit.</h1>
        <p className="mt-4 max-w-[52ch] text-[1.0625rem] leading-relaxed">
          An independent neighbourhood publication that works like a sleek
          mobile tool. Off-white dominates, petrol does the work, gold turns up
          now and then. Real photographs, plain words, room to breathe.
        </p>
        <nav aria-label="Sections" className="mt-5 flex flex-wrap gap-x-4 text-sm">
          {[["principles", "Principles"], ["tokens", "Colour"], ["type", "Type"], ["logo", "Logo"], ["components", "Components"],
            ["snapshot", "Snapshot"], ["stamp", "Stamp"], ["moment", "Moment"], ["states", "States"], ["campaign", "Campaign and social"], ["open", "Open decisions"]]
            .map(([id, l]) => <a key={id} href={`#${id}`} className="v6-link inline-flex min-h-11 items-center">{l}</a>)}
        </nav>
        <p className="mt-2 text-sm text-ink-muted">
          Archived: <Link href="/brand-lab" className="link">01</Link> · <Link href="/brand-lab/02" className="link">02</Link> · <Link href="/brand-lab/v3" className="link">V3</Link>
        </p>
      </header>

      <Section id="principles" n="01" title="Principles">
        <div className="grid gap-8 md:grid-cols-2">
          <List title="Do" items={[
            "Start at 390px. Support 320 to 480px and safe areas; adapt desktop, don't stretch the phone.",
            "Group with whitespace and hairlines. One clear primary action per screen.",
            "Regular-weight Fraunces for editorial headings; Inter for everything you read to get something done.",
            "Real, candid photographs. Label every sample.",
            "Say what we checked, never more. Verification is not a safety promise.",
          ]} />
          <List title="Avoid" items={[
            "Diagonal arrows for internal links, pill badges, ubiquitous cards and rules.",
            "Heavy serif plus coloured-italic headline formulas.",
            "Ornamental gradients, gratuitous shadows, oversized paired buttons.",
            "Retro decoration in forms and errors.",
            "Fake date stamps or filters on members' photos.",
          ]} />
        </div>
      </Section>

      <Section id="tokens" n="02" title="Colour">
        <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-4">
          {[
            ["Canvas", "#FAF6EF", "Dominant ground", "bg-background border border-line"],
            ["Petrol", "#014E4C", "Actions, links, navigation, checks", "bg-petrol"],
            ["Ink", "#102624", "Text", "bg-ink"],
            ["Muted", "#5B6B69", "Secondary text", "bg-ink-muted"],
            ["Gold", "#FDA52F", "Occasional accent, ~10% max. Ink on gold only", "bg-gold"],
            ["Petrol tint", "#E6EFEE", "Quiet notices", "bg-petrol-tint"],
            ["Gold tint", "#FFF1DC", "Campaign strips", "bg-gold-tint"],
            ["Line", "#DED8CC", "Hairlines, field borders", "bg-line"],
          ].map(([n, hex, role, cls]) => (
            <div key={n} className="border-b border-[#E8E1D6] py-4">
              <span className={`block h-12 ${cls}`} />
              <p className="mt-2 font-medium">{n} <span className="font-normal text-ink-muted tabular-nums">{hex}</span></p>
              <p className="text-sm text-ink-muted">{role}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-ink-muted">Never gold text on white or off-white.</p>
      </Section>

      <Section id="type" n="03" title="Type">
        <div className="divide-y divide-[#E8E1D6] border-y border-[#E8E1D6]">
          <Spec label="Editorial · Fraunces 400 · 34 to 60px"><p className="v6-display text-petrol">Find your people.</p></Spec>
          <Spec label="Page heading · Fraunces 400 · 30 to 40px"><p className="v6-h1">Tell us about your home.</p></Spec>
          <Spec label="Section · Fraunces 400 · 24 to 28px"><p className="v6-h2">In the host&apos;s words.</p></Spec>
          <Spec label="Body · Inter 400 · 15 to 16px"><p className="max-w-prose">Rooms, flatshares and sublets. From one person to another.</p></Spec>
          <Spec label="Label · Inter 500 · 13px"><p className="label !mb-0">Move in</p></Spec>
          <Spec label="Edition line · Inter 500 caps · 12px"><p className="v6-edition">The noticeboard · Berlin</p></Spec>
          <Spec label="VT323 · deliberate retro moments only"><p className="retro text-[1.25rem] text-petrol">SimbaCasa.exe</p></Spec>
        </div>
      </Section>

      <Section id="logo" n="04" title="Logo">
        <div className="flex flex-wrap items-end gap-8">
          <LionSeal size={96} label="SimbaCasa lion" />
          <LionSeal size={48} />
          <LionSeal size={32} />
          <span className="flex items-center gap-2.5"><LionSeal size={32} /><span className="v3-wordmark text-[1.4375rem]">SimbaCasa</span></span>
        </div>
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          The original lion, gold, on a petrol circle: a circular crop, not a new
          logo or a redraw. The wordmark stays as it is. Below 20px the rays
          merge; favicons use the existing icon set. A vector original is still
          wanted.
        </p>
      </Section>

      <Section id="components" n="05" title="Components">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <Sub>Actions</Sub>
            <div className="grid max-w-sm gap-2">
              <button className="btn btn-primary !min-h-12">Find a home</button>
              <a href="#components" className="v6-link inline-flex min-h-11 items-center justify-center">Share a home</a>
              <button className="btn btn-secondary">{explorePublishingCopy.en.search}</button>
            </div>
            <p className="mt-2 text-sm text-ink-muted">One petrol action, then a text link. No paired giant buttons.</p>
            <Sub className="mt-8">Fields</Sub>
            <div className="grid max-w-sm grid-cols-2 gap-3">
              <div className="col-span-2"><label className="label" htmlFor="bl-where">Where</label><input id="bl-where" className="field" defaultValue="Berlin" /></div>
              <div><label className="label" htmlFor="bl-in">Move in</label><input id="bl-in" type="date" max="9999-12-31" className="field" defaultValue="2026-12-20" /></div>
              <div><label className="label" htmlFor="bl-out">Move out</label><input id="bl-out" type="date" max="9999-12-31" className="field" defaultValue="2027-01-10" /></div>
            </div>
            <p role="alert" className="mt-2 text-sm text-delete">Move-out needs to be after move-in.</p>
          </div>
          <div>
            <Sub>Listing row (sample)</Sub>
            <div className="border-y border-[#E8E1D6] py-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={SAMPLES.windowLight.src} alt={SAMPLES.windowLight.alt} className="aspect-[16/10] w-full object-cover" />
              <p className="mt-3 text-[0.8125rem] font-medium text-petrol">✓ Fits your dates</p>
              <p className="mt-1 text-[1.1875rem] font-medium">Whole flat, top floor, Charlottenburg</p>
              <p className="mt-1 text-sm text-ink-muted">Charlottenburg, Berlin · Entire home · sleeps 3</p>
              <p className="mt-2"><span className="text-[1.125rem] font-semibold">about €625</span> <span className="text-sm text-ink-muted">for 21 nights</span></p>
              <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">Shared by <b className="font-medium text-ink">Sample Host</b> <VerifiedMark size={13} /></p>
              <p className="mt-2 text-xs text-ink-muted">Sample photo and data.</p>
            </div>
            <Sub className="mt-8">Near match</Sub>
            <div className="border-l-2 border-gold pl-3">
              <p className="text-[0.75rem] font-medium uppercase tracking-[0.08em] text-flexible">What doesn&apos;t fit</p>
              <p className="mt-1 text-sm">Free 20 of your 21 nights (21 Dec to 10 Jan)</p>
            </div>
            <p className="mt-2 text-sm text-ink-muted">Never says &ldquo;available&rdquo; when it isn&apos;t. Uncertain nights read &ldquo;not yet certain&rdquo;.</p>
          </div>
        </div>
      </Section>

      <Section id="snapshot" n="06" title="Simba Snapshot">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[SAMPLES.dinner, SAMPLES.cooking, SAMPLES.hinterhof, SAMPLES.dishes].map((p) => (
            <figure key={p.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.alt} className="aspect-[4/5] w-full object-cover" />
              <figcaption className="mt-1.5 text-[0.6875rem] text-ink-muted">Sample · {p.credit}, Unsplash</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          Candid, analogue-feeling photographs of real homes and everyday
          people. Licensed samples until the community shoot happens; member
          images only with permission. No filters or date stamps on members&apos;
          listing photos.
        </p>
      </Section>

      <Section id="stamp" n="07" title="Simba Stamp">
        <div className="flex flex-wrap items-center gap-12 py-4">
          <span className="v6-stamp">Room for<br />one more.</span>
          <span className="v6-stamp" style={{ transform: "rotate(4deg)" }}>Fair price,<br />promised.</span>
        </div>
        <p className="mt-2 max-w-prose text-sm text-ink-muted">
          An occasional printed accent on photos and campaign surfaces. One per
          screen at most. Never a substitute for a factual check.
        </p>
      </Section>

      <Section id="moment" n="08" title="Simba Moment">
        <Moment title="Your home is up." className="max-w-md">
          It&apos;s on the board now. People searching your dates will find it and can say hello on Telegram.
        </Moment>
        <p className="mt-3 max-w-prose text-sm text-ink-muted">
          Only for genuine milestones: published, verified. Announced politely,
          dismissible, never for errors.
        </p>
      </Section>

      <Section id="states" n="09" title="States">
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <Sub>Loading</Sub>
            <div className="h-0.5 w-full overflow-hidden bg-[#E8E1D6]"><div className="h-full w-1/3 bg-petrol" /></div>
            <p className="mt-2 text-sm text-ink-muted">Loading…</p>
          </div>
          <div>
            <Sub>Empty, truthful</Sub>
            <div className="border-l-2 border-gold pl-4">
              <p className="font-medium">New board, same neighbours.</p>
              <p className="mt-1 text-sm text-ink-muted">We&apos;ve just moved over from the Telegram group, so the first homes are still to be pinned up.</p>
            </div>
          </div>
          <div>
            <Sub>Error, plain and actionable</Sub>
            <p role="alert" className="border-l-2 border-delete pl-4 text-sm">The admins couldn&apos;t confirm your ID from the last photos. You can send new ones.</p>
          </div>
          <div>
            <Sub>404</Sub>
            <p className="v6-h2">Wrong door. It happens.</p>
            <p className="mt-1 text-sm text-ink-muted">With a way back home and to Explore.</p>
          </div>
        </div>
      </Section>

      <Section id="campaign" n="10" title="Campaign and social">
        <p className="max-w-prose text-[0.9375rem] text-ink-muted">
          Kept apart from everyday utility. Alternate full-bleed photography,
          minimal type, the noticeboard, retro announcements and the First
          Pride artwork, so the feed never repeats one template. Placeholder
          names and sample photos only.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
          <SocialPhotoStory />
          <SocialMinimalStatement />
          <SocialBoard />
          <SocialPhotoLine />
          <SocialAnnouncement />
          <SocialMinimalPledge />
        </div>
        <div className="mt-10 max-w-xl">
          <Sub>The First Pride ticket (campaign artwork)</Sub>
          <PrideTicket />
        </div>
      </Section>

      <Section id="open" n="11" title="Open decisions">
        <ul className="max-w-prose space-y-2 text-[0.9375rem]">
          {[
            "Private searches stay private unless you approve otherwise.",
            "Membership payments and renewal: not live; the membership page is a preview.",
            "First Pride eligibility, numbering and lasting recognition.",
            "Photo retention and any future credits.",
            "A vector original of the lion and cleared community photography.",
          ].map((t) => <li key={t} className="border-b border-[#E8E1D6] pb-2">{t}</li>)}
        </ul>
      </Section>
    </div>
  );
}

function Section({ id, n, title, children }: { id: string; n: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 pt-14 lg:pt-20">
      <p className="v6-edition">{n}</p>
      <h2 className="v6-h1 mt-1">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Sub({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`mb-3 text-sm font-medium text-ink-muted ${className}`}>{children}</p>;
}

function Spec({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-4 md:grid-cols-[16rem_1fr] md:items-baseline">
      <p className="text-xs text-ink-muted">{label}</p>
      <div>{children}</div>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="font-medium">{title}</p>
      <ul className="mt-2 divide-y divide-[#E8E1D6] border-y border-[#E8E1D6]">
        {items.map((t) => <li key={t} className="py-2.5 text-[0.9375rem] text-ink-muted">{t}</li>)}
      </ul>
    </div>
  );
}
