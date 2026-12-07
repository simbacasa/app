import Link from "next/link";
import type { Metadata } from "next";
import { SAMPLE_PHOTOS as P } from "@/lib/sample-photos";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PixelLion } from "@/components/brand/pixel-lion";
import { DateStamp } from "@/components/brand/snapshot";
import { Sticker } from "@/components/brand/sticker";
import { HeroHumanHome, HeroNoticeboard, HeroBoldCommunity } from "@/components/brand/v2/heroes";
import {
  Snapshot, SampleImg, ContactSheet, OsWindow, PixelIcon, RegNo, Annotation, StampFilter,
} from "@/components/brand/v2/analog";
import { SunDot, SunRule, SunPortrait } from "@/components/brand/v2/rays";
import { PassCard, TicketCard, ClubCard, PrideStory, PrintProof, PrideBadge } from "@/components/brand/v2/pride-cards";
import { SocialSet, HeaderMock } from "@/components/brand/v2/social";

export const metadata: Metadata = {
  title: "Brand Lab · Iteration 02 · SimbaCasa",
  robots: { index: false, follow: false },
};

/*
 * Brand Lab, Iteration 02: the expressive layer pushed further.
 * Iteration 01 stays at /brand-lab for comparison. Everything here is a
 * proposal; nothing on this page changes the live product.
 */
export default function BrandLab02() {
  return (
    <div className="pb-16">
      <StampFilter />
      <Cover />
      <Index />

      <Section n="01" id="home" kicker="Homepage" title="Three heroes, three temperaments."
               intro="The same brand, three ways in. Each keeps Find a home and Share a home as equal doors. Compare them at full width, then on a phone.">
        <div className="grid gap-4 text-[0.9375rem] sm:grid-cols-3">
          <Brief letter="A" name="The Human Home" text="Petrol, people, prints. The warmest of the three; leans on photography, so it needs real member photos to work." />
          <Brief letter="B" name="The Digital Noticeboard" text="The two sides of SimbaCasa side by side. The most honest about what the product is; implies hosts can see searches." />
          <Brief letter="C" name="The Bold Community" text="One statement, very large. The youngest and most confident; works without any photography at all." />
        </div>
      </Section>
      <Concept letter="A" name="The Human Home"><HeroHumanHome /></Concept>
      <Concept letter="B" name="The Digital Noticeboard" warn="Showing searches to hosts isn't possible today: searches are private to the seeker. See 09."><HeroNoticeboard /></Concept>
      <Concept letter="C" name="The Bold Community"><HeroBoldCommunity /></Concept>

      <Section n="02" id="type" kicker="Typography" title={<span className="campaign text-[clamp(2.5rem,6vw,4.25rem)]">Less hotel. More poster.</span>}
               intro="Same three typefaces. What changes is how hard they're allowed to play: bigger jumps in scale, bold Inter as a campaign voice, Fraunces at its loudest weight, and one oversized word where a sentence used to be.">
        <Typography />
      </Section>

      <Section n="03" id="rays" kicker="Sun rays" title="Three registers, used one at a time."
               intro="The rays stay, but stop being the corner decoration of every petrol box. Pick one register per surface. Decorative rays never sit under text or buttons: on phones they move into their own band.">
        <Rays />
      </Section>

      <Section n="04" id="kit" kicker="Analogue × digital" title="A small kit, not a costume."
               intro="Grown from the noticeboard SimbaCasa started as. Brand surfaces may use two of these at once, never all. Forms, search and settings use none.">
        <Kit />
      </Section>

      <Section n="05" id="photo" kicker="Photography" title="People in their homes. Not interiors."
               intro="Every photo below is a labelled sample from Unsplash, standing in for photos members would contribute. They show the direction, not SimbaCasa members or homes.">
        <Photography />
      </Section>

      <Section n="06" id="pride" kicker="The First Pride" title="Three cards worth keeping."
               intro="A pass, a ticket and a club card. Each is collectible and personal, and none looks like a bank card. Names and numbers are samples: founding hosts aren't recorded anywhere yet.">
        <Pride />
      </Section>

      <Section n="07" id="header" kicker="Header" title="Off-white to work, petrol to celebrate."
               intro="Same navigation, two tones. Functional pages get the off-white header so the content leads; brand and campaign pages keep petrol.">
        <Headers />
      </Section>

      <Section n="08" id="social" kicker="Social" title="Related, not repeated."
               intro="Six formats that share a palette, type and the lion, but not a template. Only one of them is petrol.">
        <SocialSet />
      </Section>

      <Section n="09" id="product" kicker="Product check" title="Where the pictures run ahead of the product.">
        <ProductCheck />
      </Section>

      <div className="mx-auto mt-24 max-w-6xl px-4">
        <Link href="/brand-lab" className="group flex items-center justify-between gap-4 border-y-[1.5px] border-ink py-6">
          <span>
            <span className="retro block text-[1rem] text-petrol">ITERATION 01 · WARM WEB</span>
            <span className="campaign mt-1 block text-[clamp(1.75rem,4vw,2.75rem)]">Compare with the first round</span>
          </span>
          <span aria-hidden className="campaign text-[2.5rem] transition-transform group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </div>
  );
}

/* ── Frame ───────────────────────────────────────────────────────────── */

function Cover() {
  return (
    <header className="graph-paper relative overflow-hidden border-b border-line">
      <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-14 sm:pt-16 sm:pb-20">
        <div className="flex items-center justify-between gap-4">
          <p className="retro text-[1.125rem] leading-none text-petrol">BRAND LAB · ITERATION 02</p>
          <span className="flex gap-4"><Link href="/brand-lab" className="link text-sm text-ink-muted">Iteration 01</Link><Link href="/brand-lab/v3" className="link text-sm text-ink-muted">V3, approved</Link></span>
        </div>
        <h1 className="mt-10">
          <span className="campaign block text-[clamp(3rem,11vw,8.5rem)] uppercase text-ink">Less boutique.</span>
          <span className="display-black block text-[clamp(3.25rem,12vw,9.5rem)] leading-[0.84] text-petrol">More Berlin.</span>
        </h1>
        <div className="mt-10 grid gap-8 sm:grid-cols-[1fr_auto] sm:items-end">
          <p className="max-w-[48ch] text-body text-ink-muted">
            The Warm Web system stays: logo, colours, Fraunces, Inter, VT323.
            This round pushes the expressive layer towards an independent
            community that grew out of a digital noticeboard. Everything here
            is a proposal, built from working components.
          </p>
          <div className="relative hidden sm:block">
            <OsWindow title="readme.txt" tone="ink" className="w-72" bodyClassName="p-3">
              <p className="retro text-[1.0625rem] leading-[1.2] text-ink">&gt; photos are samples<br />&gt; names are samples<br />&gt; nothing here is live_</p>
            </OsWindow>
          </div>
        </div>
      </div>
    </header>
  );
}

const SECTIONS = [
  ["home", "Homepage"], ["type", "Typography"], ["rays", "Sun rays"], ["kit", "Analogue kit"],
  ["photo", "Photography"], ["pride", "The First Pride"], ["header", "Header"], ["social", "Social"],
  ["product", "Product check"],
] as const;

function Index() {
  return (
    <nav aria-label="Iteration 02 sections" className="sticky top-0 z-20 border-b border-line bg-background/95">
      <div className="no-scrollbar mx-auto max-w-6xl overflow-x-auto px-4">
        <ol className="flex gap-5 py-3 text-sm whitespace-nowrap">
          {SECTIONS.map(([id, label], i) => (
            <li key={id}>
              <a href={`#${id}`} className="text-ink-muted hover:text-ink">
                <span className="retro mr-1.5 text-[1rem] text-petrol">{String(i + 1).padStart(2, "0")}</span>{label}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

function Section({ n, id, kicker, title, intro, children }: {
  n: string; id: string; kicker: string; title: React.ReactNode; intro?: string; children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-14 px-4 pt-20 sm:pt-28">
      <div className="rule-ink pt-4">
        <p className="flex items-baseline gap-3">
          <span className="retro text-[1.5rem] leading-none text-petrol">{n}</span>
          <span className="kicker text-ink-muted">{kicker}</span>
        </p>
        <h2 className="display-black mt-5 max-w-[18ch] text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.95]">{title}</h2>
        {intro && <p className="mt-5 max-w-2xl text-body text-ink-muted">{intro}</p>}
      </div>
      <div className="mt-10 sm:mt-12">{children}</div>
    </section>
  );
}

function Brief({ letter, name, text }: { letter: string; name: string; text: string }) {
  return (
    <a href={`#concept-${letter}`} className="card block p-4 hover:border-ink">
      <span className="campaign text-[2.5rem] text-petrol">{letter}</span>
      <span className="mt-1 block font-semibold">{name}</span>
      <span className="mt-1.5 block text-ink-muted">{text}</span>
    </a>
  );
}

function Concept({ letter, name, warn, children }: { letter: string; name: string; warn?: string; children: React.ReactNode }) {
  return (
    <div id={`concept-${letter}`} className="mt-14 scroll-mt-14">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-4 gap-y-1 px-4 pb-3">
        <span className="campaign text-[2rem] leading-none text-petrol">{letter}</span>
        <span className="font-semibold">{name}</span>
        {warn && <span className="text-meta text-flexible">{warn}</span>}
      </div>
      {children}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="kicker mb-3 text-ink-muted">{children}</p>;
}

/* ── 02 Typography ───────────────────────────────────────────────────── */

function Typography() {
  return (
    <div className="grid gap-px overflow-hidden border border-line bg-line">
      {/* Scale */}
      <div className="relative overflow-hidden bg-background px-5 py-8 sm:px-8">
        <Label>Scale: one oversized word</Label>
        <p className="display-black text-[clamp(6rem,26vw,19rem)] leading-[0.78] text-petrol">Kiez.</p>
        <p className="mt-4 max-w-[30ch] text-[0.9375rem] sm:absolute sm:right-8 sm:bottom-10 sm:mt-0">
          <span className="retro mr-2 text-petrol">N.</span>The neighbourhood you
          already know the bakery in. One word can carry a whole section.
        </p>
      </div>

      <div className="grid gap-px bg-line md:grid-cols-2">
        {/* Bold Inter */}
        <div className="bg-ink px-5 py-8 text-background sm:px-8">
          <Label><span className="text-background/70">Bold Inter: the campaign voice</span></Label>
          <p className="campaign text-[clamp(2.75rem,7vw,4.75rem)]">Find a room.<br /><span className="text-gold">Keep the people.</span></p>
          <p className="mt-5 max-w-[40ch] text-[0.875rem] text-background/75">Weight 850, tracking −5%. Headlines and campaign lines only. Sentence case by default, capitals for one or two words.</p>
        </div>
        {/* Fraunces weights */}
        <div className="bg-background px-5 py-8 sm:px-8">
          <Label>Fraunces: use the whole range</Label>
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 leading-none">
            <span className="display-light text-[clamp(2.5rem,6vw,4rem)]">quiet</span>
            <span className="display text-[clamp(2.5rem,6vw,4rem)]">warm</span>
            <span className="display-black text-[clamp(2.75rem,7vw,4.75rem)] text-petrol">loud</span>
          </div>
          <p className="mt-5 max-w-[40ch] text-[0.875rem] text-ink-muted">Light for asides, regular for reading, black (soft, wonky) for the one thing you remember. Italic for a single word, not a whole second sentence.</p>
        </div>
      </div>

      <div className="grid gap-px bg-line md:grid-cols-[1.3fr_1fr]">
        {/* Asymmetry */}
        <div className="bg-gold-tint px-5 py-8 sm:px-8">
          <Label>Asymmetry and mixed voices</Label>
          <p className="text-right">
            <span className="campaign block text-[clamp(1.75rem,4.5vw,3rem)]">Somebody&apos;s moving out.</span>
            <span className="display-black block text-[clamp(2.75rem,8vw,5.5rem)] leading-[0.9] text-petrol">Somebody&apos;s</span>
            <span className="display-light block text-[clamp(1.75rem,4.5vw,3rem)] italic">moving in.</span>
          </p>
        </div>
        {/* VT323 */}
        <div className="bg-background px-5 py-8 sm:px-8">
          <Label>VT323: small, exact, rare</Label>
          <ul className="grid gap-3 text-[0.875rem]">
            <li className="flex items-center gap-3"><DateStamp date={new Date("2026-12-06T12:00:00Z")} label="Sample date" /> date a home was shared</li>
            <li className="flex items-center gap-3"><RegNo className="text-petrol">No. 027 / 100</RegNo> numbers and editions</li>
            <li className="flex items-center gap-3"><RegNo className="text-petrol">FRAME 14A</RegNo> contact sheets, captions</li>
            <li className="flex items-center gap-3"><RegNo className="text-petrol">&gt; saved_</RegNo> one-word system moments</li>
          </ul>
          <p className="mt-4 text-[0.875rem] text-ink-muted">Never for sentences, buttons or anything someone has to read twice.</p>
        </div>
      </div>

      <div className="bg-background px-5 py-6 sm:px-8">
        <Label>Retire</Label>
        <p className="text-[0.9375rem]">
          <span className="display line-through decoration-delete/70">A regular sentence. <em>An italic answer.</em></span>
          <span className="ml-3 text-ink-muted">as the default headline shape. Keep it for one place (the footer line), not every section.</span>
        </p>
      </div>
    </div>
  );
}

/* ── 03 Rays ─────────────────────────────────────────────────────────── */

function Rays() {
  return (
    <div className="grid gap-8">
      <div className="grid gap-5 md:grid-cols-3">
        <figure>
          <div className="surface-petrol relative aspect-[4/5] overflow-hidden">
            <SunRays className="absolute -bottom-[48%] -left-[40%] w-[150%] text-gold" />
            <p className="campaign absolute right-5 top-5 text-right text-[2rem] text-background">Expressive</p>
          </div>
          <figcaption className="mt-3 text-[0.875rem]"><strong>Expressive.</strong> <span className="text-ink-muted">Large, solid, hard-cropped by the frame. One per page, on its own ground. Heroes, campaign posters, the story format.</span></figcaption>
        </figure>
        <figure>
          <div className="surface-petrol relative aspect-[4/5] overflow-hidden">
            <RayLines className="absolute -right-[60%] -top-[30%] w-[200%] text-background/[0.16]" lines={120} inner={0.06} />
            <p className="campaign absolute left-5 bottom-5 text-[2rem] text-background">Atmospheric</p>
          </div>
          <figcaption className="mt-3 text-[0.875rem]"><strong>Atmospheric.</strong> <span className="text-ink-muted">Hairlines a few tones off the surface. Safe behind text because it barely changes contrast. Cards, tickets, large petrol fields.</span></figcaption>
        </figure>
        <figure>
          <div className="relative grid aspect-[4/5] place-content-center gap-6 border border-line bg-background px-8">
            <p className="flex items-center gap-2 text-[0.9375rem]"><SunDot size={16} className="text-gold-deep" /> Rooms in Neukölln</p>
            <SunRule className="text-petrol" />
            <p className="flex items-center gap-2"><SunDot size={22} className="text-petrol" /><RegNo className="text-petrol">No. 027</RegNo></p>
            <p className="campaign text-[2rem] text-ink">Quiet</p>
          </div>
          <figcaption className="mt-3 text-[0.875rem]"><strong>Quiet.</strong> <span className="text-ink-muted">Small radial details: a divider, a bullet, a mark beside a number. The only register allowed inside the product.</span></figcaption>
        </figure>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_1.3fr]">
        <figure className="bg-petrol-tint p-6">
          <Label>With photography: the person is the face</Label>
          <SunPortrait photo={P.portrait} className="mx-auto max-w-[300px]" raysClassName="text-petrol" />
          <figcaption className="mt-4 text-[0.875rem] text-ink-muted">Member portraits sit where the lion&apos;s face would be. Uses the rays, never the logo itself.</figcaption>
        </figure>
        <figure className="surface-petrol relative overflow-hidden p-6">
          <Label><span className="text-background/70">With typography: the sun as punctuation</span></Label>
          <p className="campaign flex items-end py-6 text-[clamp(4rem,13vw,8.5rem)] text-background">
            Home<SunRays className="mb-[0.02em] ml-[0.06em] w-[0.5em] shrink-0 text-gold" inner={0.3} width={0.17} />
          </p>
          <figcaption className="relative mt-2 text-[0.875rem] text-background/80">The sun takes the place of the full stop: one word, said with conviction. Campaign lines only, never in running text.</figcaption>
        </figure>
      </div>
    </div>
  );
}

/* ── 04 Kit ──────────────────────────────────────────────────────────── */

function Kit() {
  return (
    <div className="grid gap-10">
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Label>Contact sheet</Label>
          <ContactSheet photos={[P.boxes, P.keys, P.door, P.pizza]} pick={2} />
          <p className="mt-6 text-[0.875rem] text-ink-muted">For stories about the community: a move, a dinner, a first week. The gold circle is &quot;this one&quot;.</p>
        </div>
        <div className="relative min-h-[300px]">
          <Label>Disposable-camera prints</Label>
          <Snapshot photo={P.window} date={new Date("2026-11-19T12:00:00Z")} tilt={-4} className="w-[62%]" aspect="aspect-[4/5]" />
          <Snapshot photo={P.shelf} date={new Date("2026-10-08T12:00:00Z")} tilt={5} className="absolute right-0 top-16 w-[48%]" aspect="aspect-square"
                    caption="Brand use only. Listing photos never get the border or the tilt." />
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        <div>
          <Label>Early desktop</Label>
          <OsWindow title="welcome.txt" bodyClassName="p-4">
            <div className="flex gap-3">
              <PixelLion size={44} className="shrink-0 text-petrol" />
              <div>
                <p className="font-semibold">You&apos;re verified.</p>
                <p className="mt-1 text-[0.875rem] text-ink-muted">Make yourself at home.</p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <span className="border-[1.5px] border-ink bg-gold px-4 py-1 text-[0.875rem] font-semibold shadow-[2px_2px_0_var(--color-ink)]">OK</span>
            </div>
          </OsWindow>
          <p className="mt-3 text-[0.875rem] text-ink-muted">The happy pop-up, one step further. Celebration moments only.</p>
        </div>
        <div>
          <Label>Pixel icons</Label>
          <div className="grid grid-cols-3 gap-px border border-line bg-line">
            {(["house", "key", "heart", "note", "pin", "hello"] as const).map((n) => (
              <div key={n} className="grid aspect-square place-items-center gap-1 bg-background">
                <PixelIcon name={n} size={30} className="text-petrol" />
                <span className="retro -mt-4 text-[0.875rem] text-ink-muted">{n}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.875rem] text-ink-muted">10 × 10 grid, one colour. Section markers and empty states, never as buttons.</p>
        </div>
        <div>
          <Label>Annotations and numbers</Label>
          <div className="graph-paper relative grid gap-5 p-5">
            <Annotation arrow="down-right" className="text-petrol">look, a balcony</Annotation>
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-petrol">
              <RegNo>REG. 0027</RegNo><RegNo>SC—BLN</RegNo><RegNo>14A ✓</RegNo>
            </p>
            <div className="flex items-center gap-4">
              <span className="halftone block size-14 rounded-full text-petrol" aria-hidden />
              <span className="grain block size-14 bg-petrol" aria-hidden />
              <span className="text-[0.8125rem] text-ink-muted">halftone · grain</span>
            </div>
          </div>
          <p className="mt-3 text-[0.875rem] text-ink-muted">Annotations point at something in a picture. They never explain the product.</p>
        </div>
      </div>

      <div className="card grid gap-4 p-5 text-[0.9375rem] sm:grid-cols-3">
        <p><strong>Homepage A</strong><br /><span className="text-ink-muted">prints + date stamps + one annotation</span></p>
        <p><strong>Homepage B</strong><br /><span className="text-ink-muted">graph paper + pins and tape + pixel icons</span></p>
        <p><strong>Homepage C</strong><br /><span className="text-ink-muted">registration number + grain. Nothing else.</span></p>
      </div>
    </div>
  );
}

/* ── 05 Photography ──────────────────────────────────────────────────── */

function Photography() {
  const set = [
    [P.pizza, "Shared kitchens"], [P.reading, "Everyday life"], [P.keys, "Arriving"],
    [P.door, "Berlin flats"], [P.portrait, "Candid portraits"], [P.shelf, "Personal objects"],
    [P.window, "Evening light"],
  ] as const;
  return (
    <div className="grid gap-10">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {set.map(([p, label], i) => (
          <figure key={p.id} className={i === 0 ? "col-span-2" : ""}>
            <SampleImg photo={p} className={i === 0 ? "aspect-[4/2.5] sm:aspect-[1.66/1]" : "aspect-[4/5]"} />
            <figcaption className="mt-1.5 flex justify-between gap-2 text-meta">
              <span className="font-medium">{label}</span>
              <a href={p.page} className="link truncate text-ink-muted" target="_blank" rel="noreferrer">{p.credit}</a>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5">
          <p className="font-semibold text-petrol">Look for</p>
          <ul className="mt-3 grid gap-2 text-[0.9375rem]">
            <li>Shared kitchens mid-conversation, not staged for dinner.</li>
            <li>People in their own rooms, doing their own thing.</li>
            <li>Objects that say who lives there: plants, records, a bike in the hall.</li>
            <li>Newcomers with boxes, and people who&apos;ve been here twenty years.</li>
            <li>Natural light, even when it&apos;s grey. Berlin is often grey.</li>
          </ul>
        </div>
        <div className="card p-5">
          <p className="font-semibold text-delete">Avoid</p>
          <ul className="mt-3 grid gap-2 text-[0.9375rem]">
            <li>Luxury interiors and empty show flats.</li>
            <li>Stock smiles at the camera, laptops on white sofas.</li>
            <li>Heavy retro filters on listing photos. They stay as members took them.</li>
            <li>Photos from the Telegram group without consent.</li>
            <li>Presenting a sample photo as a real member or home.</li>
          </ul>
        </div>
      </div>
      <p className="text-[0.875rem] text-ink-muted">
        Next step: a small commission or a member photo call (with consent and
        a release) for 20–30 real pictures. Until then, samples stay labelled
        and stay in the Brand Lab.
      </p>
    </div>
  );
}

/* ── 06 The First Pride ──────────────────────────────────────────────── */

function Pride() {
  return (
    <div className="grid gap-14">
      <div className="grid items-start gap-10 md:grid-cols-[0.8fr_1.2fr]">
        <figure>
          <PassCard className="mx-auto md:mx-0" />
          <figcaption className="mt-4 text-[0.875rem]"><strong>A · Analogue pass.</strong> <span className="text-ink-muted">Uncoated card, a punched hole, a typed name and a rubber stamp. Feels like a press pass or a library card.</span></figcaption>
        </figure>
        <div className="grid gap-12">
          <figure>
            <TicketCard />
            <figcaption className="mt-4 text-[0.875rem]"><strong>B · Numbered ticket.</strong> <span className="text-ink-muted">A gig ticket for the beginning of something. The stub carries the number; the perforation makes it tear-off-able in print.</span></figcaption>
          </figure>
          <figure>
            <ClubCard />
            <figcaption className="mt-4 text-[0.875rem]"><strong>C · Community card.</strong> <span className="text-ink-muted">A zine-printed club card: gold stock, ink type a little off register, the pixel lion. The most youthful of the three.</span></figcaption>
          </figure>
        </div>
      </div>

      <div>
        <Label>One design, four places (shown with B)</Label>
        <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-[1fr_0.7fr_1.1fr_0.9fr]">
          <figure>
            <div className="card overflow-hidden">
              <div className="flex items-center gap-3 border-b border-line p-4">
                <span className="grid size-11 place-items-center rounded-full bg-petrol text-sm font-semibold text-background">LK</span>
                <div>
                  <p className="font-semibold">Leyla K.</p>
                  <p className="text-meta text-ink-muted">Host in Neukölln</p>
                </div>
              </div>
              <div className="p-4"><TicketCard perfBg="var(--color-surface)" /></div>
            </div>
            <figcaption className="mt-2 text-meta text-ink-muted">Digital card, on the host&apos;s profile</figcaption>
          </figure>
          <figure>
            <PrideStory className="mx-auto max-w-[240px]" />
            <figcaption className="mt-2 text-meta text-ink-muted">Instagram story, 9:16</figcaption>
          </figure>
          <figure>
            <PrintProof><PassCard className="mx-auto max-w-[220px]" /></PrintProof>
            <figcaption className="mt-2 text-meta text-ink-muted">Printed card (shown with A, which prints best)</figcaption>
          </figure>
          <figure>
            <div className="card grid place-items-center gap-6 p-6">
              <Sticker kind="first-pride" size={150} tilt={-6} number="027" />
              <p className="flex flex-wrap items-center gap-2 text-[0.9375rem] font-semibold">Leyla K. <PrideBadge /></p>
            </div>
            <figcaption className="mt-2 text-meta text-ink-muted">Profile sticker and the small badge beside a name</figcaption>
          </figure>
        </div>
      </div>
      <p className="text-[0.875rem] text-ink-muted">
        All copy is the existing offer: the first 100 hosts, three months free.
        No new benefit, eligibility rule or permanence is implied. Who counts as
        a founding host, and whether the number is kept for good, is still a decision (see 09).
      </p>
    </div>
  );
}

/* ── 07 Headers ──────────────────────────────────────────────────────── */

function Headers() {
  return (
    <div className="grid gap-8">
      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <figure>
          <div className="overflow-x-auto border border-line"><div className="min-w-[600px]"><HeaderMock tone="light" /></div><div className="h-16 bg-background" /></div>
          <figcaption className="mt-2 text-[0.875rem]"><strong>Off-white · product.</strong> <span className="text-ink-muted">Search, listings, profiles, posting, settings. Petrol lion, ink wordmark, petrol &quot;Post&quot;.</span></figcaption>
        </figure>
        <figure>
          <div className="overflow-x-auto border border-line"><div className="min-w-[600px]"><HeaderMock tone="petrol" /></div><div className="h-16 bg-petrol-tint" /></div>
          <figcaption className="mt-2 text-[0.875rem]"><strong>Petrol · brand.</strong> <span className="text-ink-muted">Home, About, The First Pride, membership, verification success. Gold lion, as today.</span></figcaption>
        </figure>
      </div>
      <div>
        <Label>On a phone</Label>
        <div className="flex flex-wrap gap-6">
          <div className="w-full max-w-[377px] overflow-hidden border border-line"><HeaderMock tone="light" mobile /></div>
          <div className="w-full max-w-[377px] overflow-hidden border border-line"><HeaderMock tone="petrol" mobile /></div>
        </div>
        <p className="mt-4 max-w-2xl text-[0.9375rem] text-ink-muted">
          Today the phone header shows the lion alone at 30px, which reads as a
          generic sun. Proposal: lion at 34px with the wordmark beside it, and
          the secondary links in a menu so &quot;Post&quot; keeps its place.
          The menu is new UI and would need building; the links in it stay the same.
        </p>
      </div>
    </div>
  );
}

/* ── 09 Product check ────────────────────────────────────────────────── */

function ProductCheck() {
  const rows: [string, string, string][] = [
    ["Noticeboard hero (B) and social board post show people looking to everyone.",
     "Searches are private: only the seeker sees their own. Hosts can't browse them.",
     "Decide if searches become visible to members (privacy call). Until then, B can only go live with offers on the board."],
    ["First Pride cards show a name, a number and \"host since\".",
     "Nothing records founding hosts or numbers. No eligibility rule exists.",
     "Define who counts, how numbers are given, and whether recognition is permanent."],
    ["\"Three months on us\" on cards, ticket and story.",
     "There are no payments, so there's nothing to make free yet. /membership is a preview.",
     "Payment provider and how the free months are applied."],
    ["The Fair sticker on a sample offer note.",
     "Fair pricing is a pledge and an existing general report flow, not a check.",
     "Whether \"Fair\" is a self-declared pledge, a moderated mark, or neither."],
    ["Off-white header on product pages; mobile menu.",
     "One petrol header everywhere; no menu.",
     "Approve the split, then decide which pages count as brand pages."],
    ["Photo-led heroes and social posts.",
     "No community photography; samples are Unsplash and labelled.",
     "Commission or member photo call with consent."],
  ];
  return (
    <div className="grid gap-6">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-[0.9375rem]">
          <thead>
            <tr className="border-b-[1.5px] border-ink">
              <th className="py-2 pr-4 kicker">The picture shows</th>
              <th className="py-2 pr-4 kicker">The product today</th>
              <th className="py-2 kicker">Needs a decision</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line align-top">
                <td className="py-3 pr-4">{r[0]}</td>
                <td className="py-3 pr-4 text-ink-muted">{r[1]}</td>
                <td className="py-3">{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[0.875rem] text-ink-muted">
        No business logic was added in this iteration. Three lines of copy
        that Iteration 01 added (homepage, search, my posts) said hosts could
        find seekers, which isn&apos;t true yet; they now describe what a home
        search does today. Older copy on /post (&quot;hosts can find you&quot;) and
        the homepage (&quot;let hosts know what you need&quot;) predates this work
        and says the same thing: worth a look once the visibility decision is made.
      </p>
    </div>
  );
}
