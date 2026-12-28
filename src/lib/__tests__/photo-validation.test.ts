import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { inspectOptimisedPhoto } from "../photo-validation";
import { photoUrl } from "../photos";

const image = (width: number, height: number) => sharp({
  create: { width, height, channels: 3, background: "#aeccbd" },
});

/** The metadata Safari and iPhone browsers add when they redraw a photo, copied from a real upload. */
const appleExif = Buffer.from("4578696600004d4d002a00000008000187690004000000010000001a000000000003"
  + "a00100030000000100010000a002000400000001000005a0a0030004000000010000078000000000", "hex");
const applePhotoshop = Buffer.concat([
  Buffer.from("Photoshop 3.0\0"), Buffer.from("8BIM"), Buffer.from([4, 4, 0, 0, 0, 0, 0, 0]),
  Buffer.from("8BIM"), Buffer.from([4, 0x25, 0, 0, 0, 0, 0, 16]), Buffer.from("d41d8cd98f00b204e9800998ecf8427e", "hex"),
]);

async function jpegWith(...segments: [marker: number, payload: Buffer][]) {
  const jpeg = await image(100, 100).jpeg().toBuffer();
  const blocks = segments.map(([marker, payload]) => {
    const head = Buffer.from([0xff, marker, 0, 0]);
    head.writeUInt16BE(payload.length + 2, 2);
    return Buffer.concat([head, payload]);
  });
  return Buffer.concat([jpeg.subarray(0, 2), ...blocks, jpeg.subarray(2)]);
}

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

  it("accepts a photo redrawn by Safari or an iPhone", async () => {
    const photo = await jpegWith([0xe1, appleExif], [0xed, applePhotoshop]);
    const metadata = await sharp(photo).metadata();
    expect(metadata.exif).toBeDefined();
    expect(metadata.iptc).toBeDefined();
    expect(await inspectOptimisedPhoto(photo, 1920)).toBe(true);
    expect(await inspectOptimisedPhoto(photo, 512, true)).toBe(true);
  });

  it("still rejects personal metadata", async () => {
    const camera = await image(100, 100).withExif({ IFD0: { Make: "Apple" } }).jpeg().toBuffer();
    const location = await image(100, 100).withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "52/1 30/1 0/1" } }).jpeg().toBuffer();
    const caption = Buffer.concat([Buffer.from("Photoshop 3.0\x008BIM"), Buffer.from([4, 4, 0, 0, 0, 0, 0, 4]), Buffer.from("Home")]);
    expect(await inspectOptimisedPhoto(camera, 1920)).toBe(false);
    expect(await inspectOptimisedPhoto(location, 1920)).toBe(false);
    expect(await inspectOptimisedPhoto(await jpegWith([0xed, caption]), 1920)).toBe(false);
    expect(await inspectOptimisedPhoto(await jpegWith([0xe1, appleExif.subarray(0, 40)]), 1920)).toBe(false);
  });

  it("requests private variants for cards and galleries, and the original for fullscreen", () => {
    const key = "uploads/u_cleo/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";
    const original = `/api/photos/listing/${key}`;
    expect(photoUrl(key, 400)).toBe(`${original}?width=400`);
    expect(photoUrl(key, 800)).toBe(`${original}?width=800`);
    expect(photoUrl(key, 1600)).toBe(original);
  });
});
