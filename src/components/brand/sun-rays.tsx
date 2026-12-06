/**
 * The sun-ray device: the lion's mane without the face.
 *
 * Geometry taken from the logo (brand/simba-logo-source.png): 20 rays, 18°
 * apart, starting straight up; each tapers from a rounded outer end to a
 * point at about half the radius; the whole figure is slightly taller than
 * wide (0.91). Because it's the logo's own construction, a cropped corner of
 * it still reads as SimbaCasa when the logo isn't on screen.
 */

const RAYS = 20;

function rayPath(angleDeg: number, inner: number, outer: number, width: number): string {
  const a = (angleDeg * Math.PI) / 180;
  const ux = Math.sin(a), uy = -Math.cos(a);
  const nx = -uy, ny = ux;
  const hw = width / 2;
  const tip = [ux * inner, uy * inner];
  const l = [ux * outer + nx * hw, uy * outer + ny * hw];
  const r = [ux * outer - nx * hw, uy * outer - ny * hw];
  const f = (n: number) => n.toFixed(2);
  // Inner point → outer edge → a round cap → back to the point.
  return `M${f(tip[0])} ${f(tip[1])}L${f(r[0])} ${f(r[1])}A${f(hw)} ${f(hw)} 0 0 1 ${f(l[0])} ${f(l[1])}Z`;
}

export function SunRays({
  className = "",
  inner = 0.5,
  width = 0.11,
  rays = RAYS,
  rotate = 0,
  only,
  title,
}: {
  /** Colour via currentColor (text-* classes); size via width/height classes. */
  className?: string;
  /** Where the rays start, as a share of the radius. The logo uses ~0.5. */
  inner?: number;
  /** Width of a ray's outer end, as a share of the radius. Logo: ~0.11. */
  width?: number;
  rays?: number;
  rotate?: number;
  /** Draw only some rays (by index), for partial sunbursts. */
  only?: (i: number) => boolean;
  title?: string;
}) {
  const R = 100;
  const paths = Array.from({ length: rays }, (_, i) => i)
    .filter((i) => (only ? only(i) : true))
    .map((i) => rayPath((360 / rays) * i, inner * R, R - width * R * 0.5, width * R));

  return (
    <svg viewBox="-104 -104 208 208" className={className} fill="currentColor"
         role={title ? "img" : undefined} aria-hidden={title ? undefined : true}
         aria-label={title}>
      <g transform={`rotate(${rotate}) scale(0.91 1)`}>
        {paths.map((d, i) => <path key={i} d={d} />)}
      </g>
    </svg>
  );
}

/**
 * Concentric fine lines in the rays' rhythm: a quiet pattern for large petrol
 * fields (membership cards, campaign backgrounds). 80 hairlines = 4 per ray.
 */
export function RayLines({ className = "", lines = 80, inner = 0.18 }:
  { className?: string; lines?: number; inner?: number }) {
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden
         fill="none" stroke="currentColor" strokeWidth={0.35} strokeLinecap="round">
      {Array.from({ length: lines }, (_, i) => {
        const a = ((360 / lines) * i * Math.PI) / 180;
        const x = Math.sin(a), y = -Math.cos(a);
        return <line key={i} x1={x * inner * 100} y1={y * inner * 100} x2={x * 140} y2={y * 140} />;
      })}
    </svg>
  );
}
