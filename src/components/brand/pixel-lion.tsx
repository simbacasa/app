import { PIXEL_LION } from "./pixel-lion-data";

/**
 * The pixel lion. Secondary and decorative: loading moments, empty states,
 * the 404, Telegram graphics. Never a replacement for the logo, never given
 * a body, a face expression or a speech bubble.
 *
 * `reveal` draws it row by row, like an image arriving over a modem.
 */
export function PixelLion({
  size = 54, className = "", reveal = false, title,
}: { size?: number; className?: string; reveal?: boolean; title?: string }) {
  const n = PIXEL_LION.length;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges"
         className={className} fill="currentColor"
         role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {PIXEL_LION.map((row, y) => (
        <g key={y}
           style={reveal ? {
             animation: `pixel-in 1ms linear ${Math.round(y * 45)}ms both`,
           } : undefined}>
          {[...row].map((c, x) => (c === "#" ? <rect key={x} x={x} y={y} width={1.02} height={1.02} /> : null))}
        </g>
      ))}
    </svg>
  );
}
