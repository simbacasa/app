/**
 * Iteration 02: the sun rays in three registers, so they stop repeating
 * as "cropped sun in the corner of every petrol box".
 *
 * - Expressive: large, solid, cropped hard by the frame. One per page, max.
 * - Atmospheric: tonal hairlines, felt more than seen. Backgrounds.
 * - Quiet: small radial details. Dividers, bullets, around a number.
 *
 * All three reuse the logo's own geometry from ../sun-rays.
 */
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import type { SamplePhoto } from "@/lib/sample-photos";
import { SampleImg } from "./analog";

/** Quiet: a small sun, inline with text. Decorative. */
export function SunDot({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span aria-hidden className={`inline-block shrink-0 align-[-0.1em] ${className}`} style={{ width: size, height: size }}>
      <SunRays className="size-full" inner={0.42} width={0.14} />
    </span>
  );
}

/** Quiet: a rule with a small sun in the middle. */
export function SunRule({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden>
      <span className="h-px flex-1 bg-current opacity-30" />
      <SunDot size={14} />
      <span className="h-px flex-1 bg-current opacity-30" />
    </div>
  );
}

/** Atmospheric: hairlines in a tone of the surface. */
export function RayHaze({ className = "" }: { className?: string }) {
  return <RayLines className={className} lines={120} inner={0.08} />;
}

/**
 * Expressive, interacting with photography: a person (or a room) takes the
 * place of the lion's face, the rays become their mane. The photo is
 * circular and sits exactly where the rays begin.
 */
export function SunPortrait({ photo, className = "", raysClassName = "text-gold", ringClassName = "" }: {
  photo: SamplePhoto; className?: string; raysClassName?: string; ringClassName?: string;
}) {
  return (
    <div className={`relative aspect-square ${className}`}>
      <SunRays className={`absolute inset-0 size-full ${raysClassName}`} inner={0.56} width={0.1} />
      <div className={`absolute left-1/2 top-1/2 w-[48%] -translate-x-1/2 -translate-y-1/2 ${ringClassName}`}>
        <SampleImg photo={photo} className="aspect-square rounded-full" label={false} />
      </div>
    </div>
  );
}
