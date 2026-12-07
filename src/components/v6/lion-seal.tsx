import { LionMark } from "@/components/brand/lion-mark";

/**
 * V6 logo use: the original lion, gold on a petrol circle. A circular crop of
 * the existing mark (alpha mask from the original raster), not a redraw.
 */
export function LionSeal({ size = 32, className = "", label }: {
  size?: number; className?: string; label?: string;
}) {
  return (
    <span role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}
          className={`inline-grid shrink-0 place-items-center rounded-full bg-petrol ${className}`}
          style={{ width: size, height: size }}>
      <LionMark size={Math.round(size * 0.74)} className="text-gold" />
    </span>
  );
}
