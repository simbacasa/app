import { PixelIcon, type PixelIconName } from "@/components/brand/v2/analog";
/**
 * SimbaCasa V3, "Warm Web: analogue soul, digital community".
 *
 * The shared expressive kit behind the approved V3 references
 * (docs/brand/v3/desktop-reference.png, mobile-reference.png):
 * analogue prints with white edges, tape, date stamps, the gold seal,
 * tape labels, the swash underline, paper notes and the retro dialog.
 *
 * Brand surfaces use two or three of these per composition, never all.
 * The product core (forms, search, settings) uses none.
 */
import { DateStamp } from "@/components/brand/snapshot";
import { LionMark } from "@/components/brand/lion-mark";

/* ── Sample photography ──────────────────────────────────────────────── */

/**
 * Licensed sample photos (Unsplash License), stored locally in
 * public/samples so they always render. Design previews only: never
 * members, never listings. Credits in public/samples/CREDITS.md.
 */
export const SAMPLES = {
  dinner: { src: "/samples/dinner.jpg", alt: "Friends sharing dinner around a table in an apartment", credit: "Karl Hedin" },
  tvTower: { src: "/samples/tv-tower.jpg", alt: "Berlin's TV tower rising above the rooftops", credit: "Jan Ferchof" },
  portraitStreet: { src: "/samples/portrait-street.jpg", alt: "A young woman with curly hair standing on a busy street", credit: "Vitaly Gariev" },
  door: { src: "/samples/door.jpg", alt: "An open door in a Berlin apartment, plants in the room beyond", credit: "Jonas Gerlach" },
  reading: { src: "/samples/reading.jpg", alt: "Someone sitting on the floor with a book and a cup of coffee", credit: "Priscilla Du Preez" },
  windowNight: { src: "/samples/window-night.jpg", alt: "A lit window at night with rain on the glass and a plant on the sill", credit: "Sam Melchor" },
  shelf: { src: "/samples/shelf.jpg", alt: "Shelves with books, plants and small personal objects", credit: "Kailun Zhang" },
  portraitWindow: { src: "/samples/portrait-window.jpg", alt: "A man standing by a white-framed window in daylight", credit: "Fernando (@cferdo)" },
  coffee: { src: "/samples/coffee.jpg", alt: "Someone pouring coffee in a cluttered, sunny kitchen", credit: "Jason An" },
  dishes: { src: "/samples/dishes.jpg", alt: "A woman washing up at a kitchen sink in warm evening light", credit: "Spencer Plouzek" },
  cooking: { src: "/samples/cooking.jpg", alt: "Friends cooking together around a busy kitchen counter", credit: "Compagnons" },
  familyTable: { src: "/samples/family-table.jpg", alt: "Friends sharing a big meal around a checked tablecloth, shot on film", credit: "Annie Spratt" },
  windowLight: { src: "/samples/window-light.jpg", alt: "Late sun falling through a tall window across an old floor", credit: "Maximilian Bungart" },
  recordPlayer: { src: "/samples/record-player.jpg", alt: "A record playing on a turntable, the sleeve propped behind it", credit: "Chris Rosiak" },
  hinterhof: { src: "/samples/hinterhof.jpg", alt: "A Berlin back courtyard in winter, plants climbing the walls", credit: "Simeon Birkenstock" },
  portraitFridge: { src: "/samples/portrait-fridge.jpg", alt: "A man in a checked shirt at an open fridge, mid-thought", credit: "Leon Seibert" },
} as const;
export type SampleKey = keyof typeof SAMPLES;

/* ── Prints ──────────────────────────────────────────────────────────── */

/**
 * An analogue print: white edge, soft shadow, optional tilt, tape and date
 * stamp. For brand surfaces. Listing photos may sit in a print frame but
 * are never filtered, and their stamp is the day the home was shared.
 */
export function Print({
  src, alt, date, dateLabel = "Shared on", tilt = 0, tape, sample = false, className = "",
  aspect = "aspect-[4/3]", edge = "p-[3%] pb-[3.5%]", eager = false, children,
}: {
  src: string; alt: string; date?: Date | number | null; dateLabel?: string; tilt?: number;
  tape?: "top-left" | "top-right" | "top"; sample?: boolean; className?: string;
  aspect?: string; edge?: string; eager?: boolean; children?: React.ReactNode;
}) {
  // The outer box takes the caller's positioning (often `absolute`); the
  // print itself is always `relative`, for the tape and the slip.
  return (
    <div className={className} style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}>
      <figure className={`v3-print relative ${edge}`}>
        <div className={`relative overflow-hidden bg-petrol-tint ${aspect}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async"
               className="absolute inset-0 size-full object-cover text-transparent" />
          {date != null && (
            <DateStamp date={date} label={dateLabel} className="absolute right-[4%] bottom-[4%] !text-[clamp(0.9rem,1.6vw,1.375rem)]" />
          )}
          {children}
        </div>
        {sample && <SampleSlip className="left-[6%] -bottom-2.5" />}
        {tape && <Tape className={tape === "top-left" ? "-left-5 -top-3 -rotate-[32deg]" : tape === "top-right" ? "-right-5 -top-3 rotate-[30deg]" : "left-1/2 -top-3.5 -translate-x-1/2 -rotate-3"} />}
      </figure>
    </div>
  );
}

/** Translucent paper tape with torn ends. */
export function Tape({ className = "", width = "w-24" }: { className?: string; width?: string }) {
  return <span aria-hidden className={`v3-tape absolute z-[3] block h-7 ${width} ${className}`} />;
}

/** The small "SAMPLE" slip on a sample print, on tape. */
export function SampleSlip({ className = "", children = "Sample" }: { className?: string; children?: React.ReactNode }) {
  return (
    <span className={`v3-tape-label retro z-[4] -rotate-3 px-2 pt-0.5 text-[0.9375rem] uppercase leading-none tracking-[0.06em] text-ink ${className}`}>
      {children}
    </span>
  );
}

/** A gold tape label in VT323, slightly crooked: section names on the board. */
export function TapeLabel({ children, className = "", tilt = -2.5, as: Tag = "span" }: {
  children: React.ReactNode; className?: string; tilt?: number; as?: "span" | "h2" | "h3" | "p";
}) {
  return (
    <Tag className={`v3-gold-tape retro inline-block px-4 pt-1 pb-0.5 text-[clamp(1.375rem,2.2vw,1.875rem)] uppercase leading-none tracking-[0.04em] text-ink ${className}`}
         style={{ transform: `rotate(${tilt}deg)` }}>
      {children}
    </Tag>
  );
}

/* ── Type details ────────────────────────────────────────────────────── */

/** The gold brush underline under one word ("place."). Decorative. */
export function Swash({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden
         className={`pointer-events-none absolute left-[-4%] bottom-[-0.08em] h-[0.16em] w-[108%] text-gold ${className}`}>
      <path d="M3 17 C 60 7, 150 4, 297 9 C 220 9, 120 13, 18 21 C 12 21, 6 20, 3 17 Z" fill="currentColor" />
    </svg>
  );
}

/* ── Stickers and notes ──────────────────────────────────────────────── */

/**
 * The gold "Simba-verified" seal from the V3 references. An editorial
 * sticker about the community (everyone who posts has their ID checked),
 * never placed on a specific listing or person as a claim.
 */
export function GoldSeal({ size = 150, className = "", tilt = -8, lines = ["Simba-", "verified"] }: {
  size?: number; className?: string; tilt?: number; lines?: [string, string];
}) {
  const n = 22, R = 50, r = 45.5;
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const rr = i % 2 ? r : R;
    return `${(50 + rr * Math.cos(a)).toFixed(2)},${(50 + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return (
    <span role="img" aria-label="Sticker: Simba-verified, everyone who posts has their ID checked"
          className={`inline-block ${className}`} style={{ width: size, transform: `rotate(${tilt}deg)`, filter: "drop-shadow(0 3px 4px rgb(16 38 36 / 0.25))" }}>
      <svg viewBox="0 0 100 100" className="block w-full">
        <polygon points={pts} fill="var(--color-gold)" strokeLinejoin="round" stroke="var(--color-gold)" strokeWidth="2.5" />
        <text x="50" y="41" textAnchor="middle" fontFamily="var(--font-fraunces)" fontWeight="800" fontSize="15.5" fill="var(--color-petrol)" letterSpacing="-0.3">{lines[0]}</text>
        <text x="50" y="58" textAnchor="middle" fontFamily="var(--font-fraunces)" fontWeight="800" fontSize="15.5" fill="var(--color-petrol)" letterSpacing="-0.3">{lines[1]}</text>
        <path d="M40 67 l7 7 l13 -14" fill="none" stroke="var(--color-petrol)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** A torn paper note with a short word in Fraunces italic. */
export function PaperNote({ children, className = "", tilt = -6 }: { children: React.ReactNode; className?: string; tilt?: number }) {
  return (
    <span className={`v3-paper display inline-block px-5 py-4 text-center text-[clamp(1.25rem,2vw,1.75rem)] italic leading-tight text-ink ${className}`}
          style={{ transform: `rotate(${tilt}deg)` }}>
      {children}
    </span>
  );
}

/* ── Retro desktop ───────────────────────────────────────────────────── */

/**
 * The early-desktop dialog. Shown for real positive events only (after
 * verification, after posting), or as a clearly decorative "about" window
 * on brand pages. Never a blocking overlay, never a claim about the visitor.
 */
export function RetroDialog({
  title = "SimbaCasa", children, action, onClose, className = "", icon = true,
}: {
  title?: string; children: React.ReactNode; action?: React.ReactNode;
  onClose?: () => void; className?: string; icon?: boolean;
}) {
  return (
    <div className={`v3-window ${className}`}>
      <div className="flex items-center justify-between gap-3 bg-petrol px-2.5 py-1 text-background">
        <span className="retro text-[1.125rem] leading-none">{title}</span>
        {onClose ? (
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-6 place-items-center border border-background/80 bg-background text-ink">
            <CloseGlyph />
          </button>
        ) : (
          <span aria-hidden className="grid size-5 place-items-center border border-background/80 bg-background text-ink"><CloseGlyph /></span>
        )}
      </div>
      <div className="flex items-start gap-3 px-4 py-4">
        {icon && <LionMark size={42} className="mt-0.5 text-ink" />}
        <div className="retro min-w-0 flex-1 text-[1.1875rem] leading-[1.25] text-ink">{children}</div>
      </div>
      {action && <div className="flex justify-center gap-3 px-4 pb-4">{action}</div>}
    </div>
  );
}

function CloseGlyph() {
  return <svg viewBox="0 0 10 10" className="size-3" aria-hidden><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" strokeWidth="1.8" /></svg>;
}

/** The dialog's button: a bevelled-but-flat OK, with a dotted focus ring. */
export function RetroButton({ children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest}
            className={`v3-retro-btn retro min-h-11 min-w-24 px-5 text-[1.25rem] leading-none text-ink ${className}`}>
      {children}
    </button>
  );
}

/* ── Trust row ───────────────────────────────────────────────────────── */

export type IconName = PixelIconName;

export function Icon({ name, className = "size-5", title }: { name: IconName; className?: string; title?: string }) {
  return <PixelIcon name={name === "pin" ? "location" : name} className={`shrink-0 ${className}`} title={title} />;
}

/**
 * The trust row under the hero. Factual wording: IDs are checked before
 * anyone posts; prices are a pledge members make, not something we verify.
 */
export function TrustRow({ className = "", tone = "ink" }: { className?: string; tone?: "ink" | "light" }) {
  const items: [IconName, React.ReactNode][] = [
    ["verified", <>Verified<br />community</>],
    ["fair", <>Fair-price<br />pledge</>],
    ["people", <>Real people,<br />shared homes</>],
  ];
  const line = tone === "ink" ? "bg-line-strong" : "bg-background/30";
  return (
    <ul className={`flex flex-wrap items-center gap-y-4 ${className}`}>
      {items.map(([icon, label], i) => (
        <li key={i} className="flex items-center">
          {i > 0 && <span aria-hidden className={`mx-5 h-10 w-px sm:mx-7 ${line}`} />}
          <span className="flex items-center gap-3 text-[0.9375rem] leading-[1.2] sm:text-[1.0625rem]">
            <Icon name={icon} className="size-8 sm:size-9" />
            <span>{label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Arrow used in the big actions. */
export function Arrow({ className = "" }: { className?: string }) {
  return <Icon name="arrow" className={`size-6 lg:size-7 ${className}`} />;
}
