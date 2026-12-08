/**
 * The First Pride, V3: the numbered ticket (proposed launch asset) and the
 * cream analogue pass (proposed recognition, pending approval).
 *
 * No live serials exist: founding hosts aren't recorded anywhere yet. With
 * no number the stub reads "001—100" (the edition), never a made-up number.
 * Sample numbers are allowed in the Brand Lab only, and say "Sample".
 */
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";

const pad = (n: number) => String(n).padStart(3, "0");

export function PrideTicket({ number = null, name, sample = false, className = "", notchBg = "var(--color-background)", pilot = false }: {
  number?: number | null; name?: string; sample?: boolean; className?: string; notchBg?: string;
  /** The First Pride as the pilot (Sprint 1 copy): no "first 100", no free months. */
  pilot?: boolean;
}) {
  const label = pilot ? "the pilot, about 30 to 50 members"
    : number != null ? `number ${pad(number)} of 100` : "for the first 100 hosts";
  return (
    <figure role="img" aria-label={`The First Pride ticket, ${label}${name ? `, ${name}` : ""}${sample ? ". Sample" : ""}`}
            className={`@container relative grid aspect-[2.3/1] w-full max-w-[560px] select-none grid-cols-[72%_28%] ${className}`}
            style={{ filter: "drop-shadow(0 16px 18px rgb(16 38 36 / 0.3))" }}>
      {(["-top-3", "-bottom-3"] as const).map((pos) => (
        <span key={pos} aria-hidden className={`absolute right-[28%] z-[3] size-6 translate-x-1/2 rounded-full ${pos}`} style={{ background: notchBg }} />
      ))}
      <div className="v3-petrol grain relative overflow-hidden rounded-l-[8px] p-[5.5cqw]">
        <RayLines className="absolute -right-[36%] -top-[70%] w-[105%] text-background/[0.12]" lines={90} inner={0.12} />
        <div className="relative z-[2] flex h-full flex-col">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-[1.6cqw]">
              <LionMark size={20} className="text-gold" />
              <span className="text-[max(0.5rem,2.1cqw)] font-bold tracking-[0.26em] text-background/90">SIMBACASA</span>
            </span>
            <span className="retro text-[max(0.75rem,3cqw)] leading-none text-gold">{pilot ? "ADMIT ONE MEMBER" : "ADMIT ONE HOST"}</span>
          </div>
          <p className="mt-auto font-[var(--font-display)] text-[10cqw] leading-[0.86] tracking-[-0.03em] text-background"
             style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontVariationSettings: '"SOFT" 60, "WONK" 1' }}>
            The First Pride
          </p>
          <p className="mt-[2.6cqw] flex flex-wrap items-baseline gap-x-[3cqw] gap-y-1">
            <span className="text-[4.2cqw] font-extrabold tracking-[-0.03em] text-gold">{pilot ? "The pilot." : "Three months on us."}</span>
            <span className="text-[max(0.5625rem,2.2cqw)] text-background/80">{pilot ? "Berlin · about 30 to 50 members" : "Berlin · first 100 hosts"}{name ? ` · ${name}` : ""}</span>
          </p>
        </div>
      </div>
      <div className="relative overflow-hidden rounded-r-[8px] bg-gold text-ink">
        <span aria-hidden className="perforation absolute inset-y-3 left-0 w-2 -translate-x-1/2" style={{ ["--perf-bg" as string]: notchBg }} />
        <div className="flex h-full flex-col items-center justify-center gap-[1cqw] px-[2cqw] text-center">
          {!pilot && <span className="text-[max(0.5rem,1.9cqw)] font-bold tracking-[0.22em]">NO.</span>}
          {pilot
            ? <span className="retro text-[6.4cqw] leading-[0.9]">PILOT</span>
            : number != null
              ? <span className="retro text-[13cqw] leading-[0.78]">{pad(number)}</span>
              : <span className="retro text-[6.4cqw] leading-[0.9]">001<br />to 100</span>}
          <span className="retro text-[3.2cqw] leading-none">{pilot ? "2026" : number != null ? "/ 100" : "EDITION"}</span>
          {sample ? <span className="retro mt-[1cqw] text-[2.8cqw] leading-none">SAMPLE</span> : <SunRays className="mt-[1.4cqw] w-[28%]" />}
        </div>
      </div>
    </figure>
  );
}

/** The cream analogue pass. Proposed recognition, pending approval. */
export function PridePass({ number = 27, name = "[Name]", since = "[Month Year]", className = "", photo }: {
  number?: number; name?: string; since?: string; className?: string; photo?: { src: string; alt: string };
}) {
  const hole = "radial-gradient(circle at 50% 20px, transparent 8px, #000 8.5px)";
  return (
    <figure role="img" aria-label={`The First Pride pass, sample number ${pad(number)}`}
            className={`@container relative aspect-[5/7.4] w-full max-w-[300px] select-none bg-gold-tint text-petrol ${className}`}
            style={{ maskImage: hole, WebkitMaskImage: hole, borderRadius: 10, boxShadow: "inset 0 0 0 1px rgb(1 78 76 / 0.18)" }}>
      <div className="flex h-full flex-col px-[8%] pt-[17%] pb-[7%]">
        <div className="flex items-center justify-between border-b-[1.5px] border-petrol pb-[3cqw]">
          <span className="flex items-center gap-[2cqw]">
            <LionMark size={20} className="text-petrol" />
            <span className="text-[max(0.5rem,3.4cqw)] font-bold tracking-[0.24em]">SIMBACASA</span>
          </span>
          <span className="retro text-[max(0.75rem,5cqw)] leading-none">PASS {pad(number)}</span>
        </div>
        <p className="mt-[5cqw] text-[13cqw] leading-[0.86] tracking-[-0.03em]"
           style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>The First Pride</p>
        <div className="mt-[5cqw] grid grid-cols-[40%_1fr] gap-[4cqw]">
          <span className="relative block aspect-[3/4] overflow-hidden border-[1.5px] border-petrol bg-petrol-tint">
            {photo && (/* eslint-disable-next-line @next/next/no-img-element */
              <img src={photo.src} alt={photo.alt} className="absolute inset-0 size-full object-cover text-transparent" />)}
          </span>
          <dl className="grid content-start gap-[2.6cqw] text-[max(0.5rem,3cqw)] font-semibold tracking-[0.16em]">
            {[["NAME", name], ["HOST SINCE", since], ["CITY", "BERLIN"]].map(([k, v]) => (
              <div key={k}>
                <dt className="opacity-70">{k}</dt>
                <dd className="retro border-b border-petrol/50 text-[max(0.875rem,6cqw)] leading-[1.05] tracking-normal text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-[4cqw]">
          <p className="text-[max(0.5rem,3.1cqw)] leading-snug">Three months on us.<br />One of the first 100 on the new platform.</p>
          <span className="retro text-[max(0.75rem,4.4cqw)] text-petrol/70">SAMPLE</span>
        </div>
      </div>
    </figure>
  );
}
