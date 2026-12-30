/**
 * Iteration 02: the analogue-digital kit.
 *
 * A curated set, not a costume box: snapshots, contact sheets, registration
 * numbers, pixel icons, printed annotations and one early-desktop window.
 * Brand and campaign surfaces only. The product core stays quiet.
 */
import type { SamplePhoto } from "@/lib/sample-photos";
import { DateStamp } from "@/components/brand/snapshot";

/* ── Photography ─────────────────────────────────────────────────────── */

/**
 * A sample photo, always labelled as one. The petrol-tint ground shows if
 * the image can't load, so a layout never collapses.
 */
export function SampleImg({ photo, className = "", imgClassName = "", label = true, eager = false }: {
  photo: SamplePhoto; className?: string; imgClassName?: string; label?: boolean; eager?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-petrol-tint ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.src} alt={photo.alt} loading={eager ? "eager" : "lazy"}
           referrerPolicy="no-referrer"
           className={`absolute inset-0 size-full object-cover text-transparent ${imgClassName}`} />
      {label && <SampleTag className="absolute left-1.5 top-1.5" />}
    </div>
  );
}

export function SampleTag({ className = "", children = "Sample photo" }: { className?: string; children?: React.ReactNode }) {
  return (
    <span className={`pointer-events-none select-none bg-ink/70 px-1.5 py-0.5 text-[0.5625rem] font-semibold tracking-[0.12em] uppercase text-background ${className}`}>
      {children}
    </span>
  );
}

/**
 * A disposable-camera print: white border, date imprint, slight tilt.
 * Brand use only. Real listing photos never get the border or the tilt.
 */
export function Snapshot({ photo, date, tilt = 0, className = "", aspect = "aspect-[4/5]", caption, eager }: {
  photo: SamplePhoto; date?: Date | number; tilt?: number; className?: string; aspect?: string;
  caption?: React.ReactNode; eager?: boolean;
}) {
  return (
    <figure className={`print ${className}`} style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}>
      <div className="relative">
        <SampleImg photo={photo} className={aspect} eager={eager} />
        {date != null && <DateStamp date={date} className="absolute right-2 bottom-1.5" label="Sample date" />}
      </div>
      {caption && <figcaption className="px-0.5 pt-2 pb-0.5 text-[0.75rem] leading-snug text-ink-muted">{caption}</figcaption>}
    </figure>
  );
}

/**
 * A contact sheet: a strip of frames, frame numbers in VT323, sprocket holes,
 * one frame circled in gold grease pencil: "this one".
 */
export function ContactSheet({ photos, pick = 1, className = "", start = 12 }: {
  photos: SamplePhoto[]; pick?: number; className?: string; start?: number;
}) {
  return (
    <div className={`bg-ink text-background/70 px-3 py-2 ${className}`} aria-label="Contact sheet of sample photos" role="group">
      <Sprockets />
      <div className="grid gap-2 py-1.5" style={{ gridTemplateColumns: `repeat(${photos.length}, minmax(0, 1fr))` }}>
        {photos.map((p, i) => (
          <div key={p.id} className="relative">
            <SampleImg photo={p} className="aspect-[3/2]" label={false} />
            {i === pick && (
              <svg className="pointer-events-none absolute -inset-2 overflow-visible text-gold" viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden>
                <path d="M8 38 C 6 14, 40 4, 70 8 C 96 12, 99 40, 88 56 C 74 72, 26 70, 10 54 C 4 46, 12 30, 22 26"
                      fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            <span className="retro absolute -bottom-0.5 left-0 translate-y-full text-[0.8125rem] leading-none text-gold/80">
              {start + i}{i === pick ? "A ✓" : "A"}
            </span>
          </div>
        ))}
      </div>
      <div className="h-3" />
      <Sprockets />
      <p className="sr-only">Sample photos. The circled frame is the pick.</p>
    </div>
  );
}

function Sprockets() {
  return <div aria-hidden className="h-2 w-full"
              style={{ backgroundImage: "linear-gradient(90deg, rgb(250 246 239 / 0.55) 0 7px, transparent 7px 14px)", backgroundSize: "14px 100%", borderRadius: 1 }} />;
}

/* ── Marks and numbers ───────────────────────────────────────────────── */

/** A small registration number, like on a printed form. */
export function RegNo({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`retro text-[0.9375rem] leading-none tracking-[0.06em] ${className}`}>{children}</span>;
}

/**
 * A printed annotation: a short note in Fraunces italic with a drawn arrow.
 * For brand surfaces only, never to explain the product (use real copy).
 */
export function Annotation({ children, arrow = "down-left", className = "" }: {
  children: React.ReactNode; arrow?: "down-left" | "down-right" | "left" | "right" | "up-left" | "none"; className?: string;
}) {
  const paths: Record<string, string> = {
    "down-left": "M54 4 C 50 22, 34 34, 10 38 M10 38 L 20 30 M10 38 L 21 43",
    "down-right": "M6 4 C 10 22, 26 34, 50 38 M50 38 L 40 30 M50 38 L 39 43",
    left: "M56 20 C 40 12, 24 14, 6 22 M6 22 L 16 14 M6 22 L 17 28",
    right: "M4 20 C 20 12, 36 14, 54 22 M54 22 L 44 14 M54 22 L 43 28",
    "up-left": "M54 40 C 46 22, 30 10, 8 6 M8 6 L 19 3 M8 6 L 15 15",
  };
  const svg = arrow !== "none" && (
    <svg viewBox="0 0 60 46" className="h-8 w-11 shrink-0 overflow-visible" aria-hidden fill="none"
         stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[arrow]} />
    </svg>
  );
  const before = arrow === "left" || arrow === "down-left" || arrow === "up-left";
  return (
    <span className={`${/(^|\s)hidden(\s|$)/.test(className) ? "" : "inline-flex"} items-start gap-1 display italic text-[0.9375rem] leading-tight ${className}`}>
      {before && svg}
      <span className="max-w-[16ch]">{children}</span>
      {!before && svg}
    </span>
  );
}

/** Masking tape, for notes on the noticeboard. */
export function Tape({ className = "", tilt = -6 }: { className?: string; tilt?: number }) {
  return <span aria-hidden className={`tape absolute block h-5 w-16 ${className}`} style={{ transform: `rotate(${tilt}deg)` }} />;
}

/** A drawing pin. */
export function Pin({ className = "", color = "var(--color-petrol)" }: { className?: string; color?: string }) {
  return (
    <span aria-hidden className={`absolute block size-3.5 rounded-full ${className}`}
          style={{ background: `radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.55), transparent 45%), ${color}`, boxShadow: "1px 2px 2px rgb(16 38 36 / 0.35)" }} />
  );
}

/* ── Early desktop ───────────────────────────────────────────────────── */

/**
 * One early-desktop window. The reference is the feeling (a window, a close
 * box, a title bar), not a specific operating system.
 */
export function OsWindow({ title, children, className = "", bodyClassName = "p-4", tone = "petrol" }: {
  title: string; children: React.ReactNode; className?: string; bodyClassName?: string; tone?: "petrol" | "ink";
}) {
  const bar = tone === "petrol" ? "bg-petrol text-background" : "bg-ink text-background";
  return (
    <div className={`os-window ${className}`}>
      <div className={`${bar} flex items-center gap-2 px-1.5 py-1`}>
        <span aria-hidden className="size-3.5 border border-background/80 bg-transparent" />
        <span aria-hidden className="os-titlebar h-2.5 flex-1 text-background/35" />
        <span className="retro px-1 text-[1rem] leading-none">{title}</span>
        <span aria-hidden className="os-titlebar h-2.5 flex-1 text-background/35" />
        <span aria-hidden className="size-3.5 border border-background/80" />
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

/* ── Pixel icons ─────────────────────────────────────────────────────── */

const ICONS = {
  back: ["..........",".....##...","....##....","...##.....","..##......","..##......","...##.....","....##....",".....##...",".........."],
  chevron: ["..........","..........","..........","##......##",".##....##.","..##..##..","...####...","....##....","..........",".........."],
  "zoom-in": ["..###.....",".#...#....","#..#..#...","#.###.#...","#..#..#...",".#...#....","..###.#...","......###.",".......###","........#."],
  close: ["..........",".##....##.","..##..##..","...####...","....##....","....##....","...####...","..##..##..",".##....##.",".........."],
  grip: ["..........","..##..##..","..##..##..","..........","..##..##..","..##..##..","..........","..##..##..","..##..##..",".........."],
  swap: ["..........","......##..",".......##.","##########",".......##.","..##......","##########",".##.......","..##......",".........."],

  pause: ["..........",".###..###.",".###..###.",".###..###.",".###..###.",".###..###.",".###..###.",".###..###.",".###..###.",".........."],

  verified: [
    "....##....",
    "...####...",
    "..######..",
    ".########.",
    ".######.#.",
    ".##.##.##.",
    "..##..##..",
    "..######..",
    "...####...",
    "....##....",
  ],
  fair: [
    "..######..",
    ".#......#.",
    "#........#",
    ".#......#.",
    "##########",
    "#........#",
    ".########.",
    "#........#",
    ".#......#.",
    "..######..",
  ],
  people: [
    ".##....##.",
    "####..####",
    "####..####",
    ".##....##.",
    "..........",
    ".###..###.",
    "#####.####",
    "##########",
    "##########",
    "..........",
  ],
  room: [
    "..........",
    "#.........",
    "#.###.....",
    "#.###.....",
    "#.....###.",
    "##########",
    "##########",
    "#........#",
    "#........#",
    "..........",
  ],
  person: [
    "....##....",
    "...####...",
    "...####...",
    "....##....",
    "..........",
    "...####...",
    "..######..",
    ".########.",
    ".########.",
    "..........",
  ],
  calendar: [
    "..#....#..",
    "..#....#..",
    "##########",
    "#........#",
    "##########",
    "#.#.##.#.#",
    "#........#",
    "#.#.##.#.#",
    "#........#",
    "##########",
  ],
  arrow: [
    "..........",
    ".....##...",
    "......##..",
    ".......##.",
    "##########",
    "##########",
    ".......##.",
    "......##..",
    ".....##...",
    "..........",
  ],
  location: [
    "...####...",
    "..######..",
    ".###..###.",
    ".##....##.",
    ".##....##.",
    "..##..##..",
    "..######..",
    "...####...",
    "....##....",
    "..........",
  ],
  euro: [
    "...#####..",
    "..##...##.",
    ".##.......",
    "#####.....",
    ".##.......",
    "#####.....",
    ".##.......",
    "..##...##.",
    "...#####..",
    "..........",
  ],
  search: [
    "..####....",
    ".##..##...",
    "##....##..",
    "##....##..",
    "##....##..",
    ".##..##...",
    "..#####...",
    "......##..",
    ".......##.",
    "........##",
  ],
  map: [
    "..#...#...",
    "###...####",
    "#..####..#",
    "#..#..#..#",
    "#..#..#..#",
    "#..#..#..#",
    "#..#..#..#",
    "#..####..#",
    "####..####",
    "...#...#..",
  ],
  list: [
    "..........",
    "##..######",
    "##..######",
    "..........",
    "##..######",
    "##..######",
    "..........",
    "##..######",
    "##..######",
    "..........",
  ],
  photo: [
    "##########",
    "#........#",
    "#.....##.#",
    "#.....##.#",
    "#..#.....#",
    "#.###.##.#",
    "#######.##",
    "#######.##",
    "#........#",
    "##########",
  ],
  check: [
    "..........",
    "..........",
    ".......##.",
    "......##..",
    ".##..##...",
    "..####....",
    "...##.....",
    "..........",
    "..........",
    "..........",
  ],
  wifi: [
    "..######..",
    "##......##",
    "..........",
    "...####...",
    ".##....##.",
    "..........",
    "....##....",
    "...#..#...",
    "..........",
    "....##....",
  ],
  workspace: [
    "##########",
    "#........#",
    "#........#",
    "#........#",
    "##########",
    "....##....",
    "...####...",
    "..........",
    ".########.",
    "..........",
  ],
  access: [
    "....##....",
    "....##....",
    "...####...",
    "....##....",
    "....#####.",
    "..#.##....",
    ".#..###...",
    ".#....##..",
    "..##..#.##",
    "....##....",
  ],
  washer: [
    "##########",
    "#.##..##.#",
    "##########",
    "#..####..#",
    "#.##..##.#",
    "#.#.##.#.#",
    "#.#.##.#.#",
    "#.##..##.#",
    "#..####..#",
    "##########",
  ],
  balcony: [
    "..........",
    "#.#.##.#.#",
    "#.#.##.#.#",
    "##########",
    "#.#.##.#.#",
    "#.#.##.#.#",
    "##########",
    "##########",
    "..#....#..",
    "..........",
  ],
  bath: [
    ".##.......",
    "#..#......",
    "#.........",
    "#.........",
    "##########",
    "#........#",
    ".#......#.",
    "..######..",
    "..#....#..",
    "..........",
  ],
  elevator: [
    "##########",
    "#...##...#",
    "#..####..#",
    "#.######.#",
    "#........#",
    "#........#",
    "#.######.#",
    "#..####..#",
    "#...##...#",
    "##########",
  ],
  house: [
    "....##....",
    "...####...",
    "..##..##..",
    ".##....##.",
    "##......##",
    ".#......#.",
    ".#..##..#.",
    ".#..##..#.",
    ".#..##..#.",
    ".########.",
  ],
  key: [
    "..........",
    ".###......",
    "#...#.....",
    "#...######",
    "#...#..#.#",
    ".###...#.#",
    "..........",
    "..........",
    "..........",
    "..........",
  ],
  heart: [
    "..........",
    ".##....##.",
    "####..####",
    "##########",
    "##########",
    ".########.",
    "..######..",
    "...####...",
    "....##....",
    "..........",
  ],
  note: [
    ".########.",
    ".#......#.",
    ".#.####.#.",
    ".#......#.",
    ".#.###..#.",
    ".#......#.",
    ".#.####.#.",
    ".#......#.",
    ".#....###.",
    ".######...",
  ],
  pin: [
    "...####...",
    "..######..",
    "..######..",
    "...####...",
    "..######..",
    ".########.",
    "....##....",
    "....##....",
    "....#.....",
    "....#.....",
  ],
  bell: [
    "....##....",
    "...####...",
    "..######..",
    "..######..",
    "..######..",
    "..######..",
    ".########.",
    "##########",
    "..........",
    "....##....",
  ],
  hello: [
    "..........",
    "#########.",
    "#.......#.",
    "#.#.#.#.#.",
    "#.......#.",
    "#########.",
    "..##......",
    ".#........",
    "..........",
    "..........",
  ],
} as const;

export type PixelIconName = keyof typeof ICONS;

export function PixelIcon({ name, size = 20, className = "", title }: {
  name: PixelIconName; size?: number; className?: string; title?: string;
}) {
  const g = ICONS[name];
  return (
    <svg viewBox="0 0 10 10" width={size} height={size} shapeRendering="crispEdges" fill="currentColor"
         className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {g.flatMap((row, y) => [...row].map((c, x) => c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} /> : null))}
    </svg>
  );
}

/** The SVG filter behind .stamp-ink. Render once per page. */
export function StampFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="sc-stamp">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.35" result="m" />
        <feComposite in="SourceGraphic" in2="m" operator="in" />
      </filter>
    </svg>
  );
}
