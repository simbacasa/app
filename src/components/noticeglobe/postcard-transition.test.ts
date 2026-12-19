import { describe, expect, it, vi } from "vitest";
import { animatePostcard } from "./postcard-transition";

function panel() {
  const animate = vi.fn();
  const element = {
    getBoundingClientRect: () => ({ left: 200, top: 100, width: 400, height: 300 }),
    animate,
  } as unknown as HTMLElement;
  return { element, animate };
}

describe("NoticeGlobe postcard animation", () => {
  it("places the miniature title bar at the exact pin in either direction", () => {
    const { element, animate } = panel();
    const point = { x: 90, y: 120 };
    animatePostcard(element, { point });
    animatePostcard(element, { point, closing: true });
    const miniature = { transform: "translate(-310px, -4px) scale(0.075)", transformOrigin: "50% 24px" };
    expect(animate).toHaveBeenNthCalledWith(1,
      [expect.objectContaining(miniature), expect.objectContaining({ opacity: 1 })],
      expect.objectContaining({ duration: 700 }));
    expect(animate).toHaveBeenNthCalledWith(2,
      [expect.objectContaining({ opacity: 1 }), expect.objectContaining(miniature)],
      expect.objectContaining({ duration: 550 }));
  });

  it("keeps a settled window in place when switching destinations", () => {
    const { element, animate } = panel();
    animatePostcard(element, { switching: true });
    expect(animate).toHaveBeenCalledWith(
      [{ opacity: .76 }, { transform: "translate(0, 0) scale(1)", opacity: 1 }],
      expect.objectContaining({ duration: 350 }),
    );
  });

  it("continues an interrupted mobile opening from its current frame", () => {
    const { element, animate } = panel();
    const interrupted = { transform: "matrix(.5, 0, 0, .5, 30, 40)", opacity: .9 };
    animatePostcard(element, { mobile: true });
    animatePostcard(element, { closing: true, mobile: true, interrupted });
    expect(animate.mock.calls[0][1].duration).toBe(800);
    expect(animate.mock.calls[1][1].duration).toBe(650);
    expect(animate.mock.calls[1][0][0]).toMatchObject(interrupted);
  });
});
