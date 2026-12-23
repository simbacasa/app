import { expect, it, vi } from "vitest";
import { PUBLISHING_SCENE_DURATION, publishingSceneRenderer } from "../publishing-scene";

function scene(kind: "offer" | "search") {
  const pixels = {
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(),
    fill: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn(), save: vi.fn(), restore: vi.fn(),
    translate: vi.fn(), scale: vi.fn(), fillStyle: "", imageSmoothingEnabled: true,
  };
  const lion = {} as HTMLImageElement;
  const pin = {} as HTMLImageElement;
  const draw = publishingSceneRenderer(pixels as unknown as CanvasRenderingContext2D, lion, pin, kind);
  return { draw, pixels, lion, pin };
}

it.each(["offer", "search"] as const)("runs, pins a postcard and settles the %s scene at 4.8 seconds", kind => {
  const { draw, pixels, lion, pin } = scene(kind);
  draw(0.5);
  expect(pixels.imageSmoothingEnabled).toBe(false);
  expect(pixels.drawImage.mock.calls[0]?.[0]).toBe(lion);
  expect(pixels.drawImage.mock.calls.some(([asset]) => asset === pin)).toBe(false);

  pixels.drawImage.mockClear();
  draw(2.5);
  expect(pixels.drawImage.mock.calls[0]?.[0]).toBe(pin);
  expect(pixels.drawImage.mock.calls[1]?.[0]).toBe(lion);

  pixels.drawImage.mockClear();
  draw(PUBLISHING_SCENE_DURATION);
  const final = [...pixels.drawImage.mock.calls];
  expect(PUBLISHING_SCENE_DURATION).toBe(4.8);
  expect(final[1]).toEqual([lion, 0, 0, 40, 26, 0, 0, 40, 26]);
  pixels.drawImage.mockClear();
  draw(PUBLISHING_SCENE_DURATION);
  expect(pixels.drawImage.mock.calls).toEqual(final);
});
