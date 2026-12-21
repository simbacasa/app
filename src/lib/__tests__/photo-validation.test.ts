import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { inspectOptimisedPhoto } from "../photo-validation";
import { photoUrl } from "../photos";

const image = (width: number, height: number) => sharp({
  create: { width, height, channels: 3, background: "#aeccbd" },
});

describe("photo processing", () => {
  it.each([[1920, 1000], [1000, 1920], [85, 85]])("accepts an optimised %i × %i JPEG", async (width, height) => {
    expect(await inspectOptimisedPhoto(await image(width, height).jpeg().toBuffer(), 1920)).toBe(true);
  });

  it("rejects images with the wrong format, resolution or square crop", async () => {
    expect(await inspectOptimisedPhoto(await image(100, 100).png().toBuffer(), 512, true)).toBe(false);
    expect(await inspectOptimisedPhoto(await image(1930, 100).jpeg().toBuffer(), 1920)).toBe(false);
    expect(await inspectOptimisedPhoto(await image(300, 240).jpeg().toBuffer(), 512, true)).toBe(false);
    expect(await inspectOptimisedPhoto(await image(85, 85).jpeg().toBuffer(), 512, true)).toBe(true);
  });

  it("rejects metadata and unreadable image data", async () => {
    expect(await inspectOptimisedPhoto(await image(100, 100).withMetadata({ orientation: 6 }).jpeg().toBuffer(), 512, true)).toBe(false);
    await expect(inspectOptimisedPhoto(new Uint8Array([255, 216, 255]), 1920)).rejects.toThrow();
  });

  it("requests private variants for cards and galleries, and the original for fullscreen", () => {
    const key = "uploads/u_cleo/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";
    const original = `/api/photos/listing/${key}`;
    expect(photoUrl(key, 400)).toBe(`${original}?width=400`);
    expect(photoUrl(key, 800)).toBe(`${original}?width=800`);
    expect(photoUrl(key, 1600)).toBe(original);
  });
});
