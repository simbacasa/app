import type { CSSProperties } from "react";
import styles from "./noticeglobe.module.css";

/** The place behind a pin, at once on hover and focus. On the homepage's globe and on Explore's. `x` is where the pin is, in pixels. */
export function PinLabel({ names, x, stageWidth, below = false, de = false, className = "" }: {
  names: readonly string[]; x: number; stageWidth: number; below?: boolean; de?: boolean; className?: string;
}) {
  const inside = Math.min(Math.max(76, stageWidth - 76), Math.max(76, x));
  const more = names.length > 3 ? names.length - 2 : 0;
  return <span data-below={below || undefined} aria-hidden="true" className={`${styles.markerTooltip} ${className}`}
    style={{ "--tooltip-offset": `${inside - x}px` } as CSSProperties}>
    {(more ? names.slice(0, 2) : names).join(", ")}{more > 0 && (de ? ` +\u00a0${more}\u00a0weitere` : ` +\u00a0${more}\u00a0more`)}
  </span>;
}
