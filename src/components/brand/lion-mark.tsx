/**
 * The SimbaCasa lion — the original mark, never redrawn.
 *
 * The only source is brand/simba-logo-source.png (raster). This component
 * uses an alpha mask cut from that PNG, so the mark can take any brand colour
 * (gold on petrol, petrol on off-white, ink for monochrome) without a
 * redrawing. When a vector original turns up, swap the mask for it here.
 *
 * Usage rules (see /brand-lab):
 * - Gold on petrol is the primary lock-up. Petrol on off-white is the second.
 * - Monochrome: ink on off-white, off-white on ink or petrol.
 * - Never gold on off-white (1.8:1, it disappears), never on photos without a
 *   petrol field behind it, never outlined, stretched, rotated or recoloured
 *   outside the palette.
 * - Clear space: the height of the mark ÷ 4 on every side.
 * - Minimum size: 20px on screen (rays merge below that; favicons use the
 *   thickened icon set from scripts/make-icons.sh instead).
 */
export const LION_RATIO = 468 / 512;

export function LionMark({
  size = 32, className = "", label,
}: {
  /** Height in px. Width follows the mark's own proportions. */
  size?: number;
  /** Colour comes from `currentColor`: set it with a text-* class. */
  className?: string;
  /** Accessible name. Omit when the mark sits next to the word SimbaCasa. */
  label?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        width: Math.round(size * LION_RATIO),
        height: size,
        maskImage: "url(/brand/lion-mask.png)",
        WebkitMaskImage: "url(/brand/lion-mask.png)",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

/**
 * Mark + name, set in Fraunces. A typographic lock-up, not a new logo: the
 * mark is untouched, the name is simply typeset beside it.
 */
export function Lockup({
  size = 32, className = "", markClassName = "text-gold",
}: { size?: number; className?: string; markClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.4em] ${className}`}
          style={{ fontSize: size * 0.62 }}>
      <LionMark size={size} className={markClassName} />
      <span className="display tracking-tight leading-none">
        Simba<em>Casa</em>
      </span>
    </span>
  );
}
