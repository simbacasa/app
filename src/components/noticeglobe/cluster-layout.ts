type ClusterPoint = { x: number; y: number };
type ClusterBounds = { left: number; right: number; top: number; bottom: number };

/** Position a menu in viewport coordinates with room for complete options. */
export function clusterDropdown(anchor: ClusterPoint, bounds: ClusterBounds, preferredWidth: number, row: number, count: number) {
  const inset = 6;
  const gap = 14;
  const width = Math.min(preferredWidth, Math.max(0, bounds.right - bounds.left - inset * 2));
  const left = Math.min(bounds.right - inset - width, Math.max(bounds.left + inset, anchor.x - width / 2));
  const y = Math.max(bounds.top, Math.min(bounds.bottom, anchor.y));
  const aboveRoom = Math.max(0, y - gap - bounds.top - inset);
  const belowRoom = Math.max(0, bounds.bottom - inset - y - gap);
  const above = belowRoom < row * count + 2 && aboveRoom > belowRoom;
  const { overflow, height } = clusterMenuFit(above ? aboveRoom : belowRoom, row, count);
  return { left, top: above ? y - gap - height : y + gap, width, height, overflow };
}

/** Fit whole options inside the menu, including its 1px borders. */
export function clusterMenuFit(room: number, row: number, count: number) {
  const fullHeight = row * count + 2;
  const overflow = fullHeight > room;
  const completeRows = Math.max(0, Math.floor((room - 2) / row));
  return { overflow, height: overflow ? (completeRows ? completeRows * row + 2 : 0) : fullHeight };
}
