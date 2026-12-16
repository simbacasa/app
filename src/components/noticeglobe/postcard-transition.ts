export type ScreenPoint = { x: number; y: number };

export const postcardTiming = {
  desktop: { open: 700, close: 550 },
  mobile: { open: 800, close: 650 },
  switch: 350,
};
export const postcardEase = "cubic-bezier(.27,.58,.28,1)";

export function postcardFrame(panel: HTMLElement): Keyframe {
  const { transform, opacity } = getComputedStyle(panel);
  return { transform, opacity: Number(opacity) };
}

const resting = { transform: "translate(0, 0) scale(1)", opacity: 1 };

export function animatePostcard(panel: HTMLElement, options: {
  point?: ScreenPoint;
  closing?: boolean;
  switching?: boolean;
  interrupted?: Keyframe;
  mobile?: boolean;
}) {
  const { point, closing, switching, interrupted, mobile } = options;
  const timing = mobile ? postcardTiming.mobile : postcardTiming.desktop;
  if (switching) {
    return panel.animate([interrupted ?? { opacity: .76 }, resting], {
      duration: postcardTiming.switch,
      easing: "ease-out",
      fill: "both",
    });
  }

  const box = panel.getBoundingClientRect();
  // Anchor at the centre of the title bar. The travel path stays stable even
  // if translated copy or late-arriving listing data needs more space below.
  const x = point ? point.x - box.left - box.width / 2 : 0;
  const y = point ? point.y - box.top - 24 : 6;
  const miniature = { transform: `translate(${x}px, ${y}px) scale(${point ? .075 : .96})`, opacity: point ? .8 : 0 };
  const transformOrigin = "50% 24px";
  return panel.animate(closing
    ? [{ ...(interrupted ?? resting), transformOrigin }, { ...miniature, opacity: 0, transformOrigin }]
    : [{ ...miniature, transformOrigin }, { ...resting, transformOrigin }], {
    duration: closing ? timing.close : timing.open,
    easing: closing ? "cubic-bezier(.35,.03,.62,.92)" : postcardEase,
    fill: "both",
  });
}
