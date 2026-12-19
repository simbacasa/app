export type ClusterPoint = { x: number; y: number };

type FanPoint = ClusterPoint & { side: "left" | "right"; labelWidth: number; spacing: number };

/** Unfold in one wing when there is room, or two wings on a crowded globe. */
export function fanPositions(anchor: ClusterPoint, count: number, width: number): FanPoint[] {
  if (count === 0 || width <= 0) return [];
  const wings = count > 4 ? 2 : 1;
  const rows = Math.ceil(count / wings);
  const spacing = Math.min(42, (width - 30) / Math.max(1, rows - 1));
  const halfHeight = spacing * (rows - 1) / 2;
  const centerY = Math.max(15 + halfHeight, Math.min(width - 15 - halfHeight, anchor.y * width));
  const labelsLeft = anchor.x >= .5;
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / wings) - (rows - 1) / 2;
    const left = wings === 2 ? index % 2 === 0 : labelsLeft;
    const target = wings === 2
      ? Math.min(.61, Math.max(.39, anchor.x)) * width + (left ? -18 : 18)
      : width * anchor.x + (left ? -1 : 1) * (46 - 3 * Math.abs(row));
    const x = Math.max(width * .36, Math.min(width * .64, target));
    return {
      x: x / width,
      y: (centerY + row * spacing) / width,
      side: left ? "left" : "right",
      labelWidth: Math.max(28, Math.min(150, (left ? x : width - x) - 17)),
      spacing,
    };
  });
}
