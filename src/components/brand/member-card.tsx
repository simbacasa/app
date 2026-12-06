/**
 * The First Pride membership card: a printed card, numbered 001–100.
 *
 * DESIGN PROPOSAL. Nothing in the database marks founding hosts or assigns
 * numbers yet; pages pass sample numbers. Permanent recognition needs a
 * product decision before it's wired to real data.
 */
import { LionMark } from "./lion-mark";
import { SunRays } from "./sun-rays";

export function FirstPrideCard({
  number = 27, name, city = "Berlin", className = "", since,
}: {
  number?: number; name?: string | null; city?: string; className?: string; since?: string;
}) {
  const no = String(number).padStart(3, "0");
  return (
    <figure
      className={`surface-petrol grain @container relative overflow-hidden aspect-[1.586/1] w-full max-w-[420px] select-none ${className}`}
      style={{ borderRadius: 10, boxShadow: "0 1px 0 rgb(255 255 255 / 0.08) inset, 0 18px 30px -18px rgb(16 38 36 / 0.55)" }}
      aria-label={`The First Pride membership card, number ${no} of 100${name ? `, ${name}` : ""}`}
    >
      {/* A cropped sun: the card's quiet signature. */}
      <SunRays className="absolute -right-[26%] -bottom-[62%] w-[72%] text-gold/90" />
      <div className="relative z-[2] flex h-full flex-col justify-between p-[6%]">
        <div className="flex items-start justify-between">
          <span className="flex items-center gap-2">
            <LionMark size={22} className="text-gold" />
            <span className="text-[max(0.5rem,2.6cqw)] font-semibold tracking-[0.28em] text-background/90">SIMBACASA</span>
          </span>
        </div>

        <div>
          <p className="display text-[9cqw] leading-none text-background">
            The First <em>Pride</em>
          </p>
          <p className="retro mt-[2cqw] text-[8.5cqw] leading-none text-gold">
            No. {no} / 100
          </p>
        </div>

        <div className="flex items-end justify-between gap-3 text-background/85">
          <div className="min-w-0">
            {name && <p className="text-[max(0.6875rem,3.4cqw)] font-medium text-background truncate">{name}</p>}
            <p className="text-[max(0.5rem,2.5cqw)] font-semibold tracking-[0.24em]">{city.toUpperCase()}{since ? ` · ${since}` : ""}</p>
          </div>
          <p className="display text-[max(0.625rem,3.3cqw)] italic text-right leading-tight shrink-0 relative">
            Here from<br />the beginning.
          </p>
        </div>
      </div>
    </figure>
  );
}
