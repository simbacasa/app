import sharp from "sharp";
import { MAX_LISTING_PHOTO_DIMENSION, MAX_PHOTO_BYTES, readListingPhoto } from "./photos";

const MAX_AVATAR_DIMENSION = 512;

export async function inspectOptimisedPhoto(bytes: Uint8Array, maxDimension: number, square = false) {
  const image = sharp(bytes, { limitInputPixels: maxDimension ** 2, failOn: "warning" });
  const { format, width, height, exif, iptc, xmp } = await image.metadata();
  if (format !== "jpeg" || !width || !height || Math.max(width, height) > maxDimension
    || (square && width !== height) || xmp
    || (exif && !hasOnlyTechnicalExif(exif)) || (iptc && !isEmptyPhotoshopBlock(iptc))) return false;
  await image.stats(); // Decode the pixels too, so a valid header alone does not pass.
  return true;
}

// Safari and every iPhone browser add these to a photo they have just redrawn. They describe the
// pixels, never the person or place: resolution, colour space and size.
const TECHNICAL_IFD0_TAGS = new Set([0x011a, 0x011b, 0x0128]);
const TECHNICAL_EXIF_TAGS = new Set([0xa001, 0xa002, 0xa003]);
const ORIENTATION = 0x0112;
const EXIF_IFD = 0x8769;

/** False for anything beyond those tags, such as a location, camera, date, thumbnail or rotation. */
function hasOnlyTechnicalExif(exif: Buffer) {
  try {
    const tiff = exif.subarray(exif.toString("latin1", 0, 6) === "Exif\0\0" ? 6 : 0);
    const order = tiff.toString("latin1", 0, 2);
    if (order !== "MM" && order !== "II") return false;
    const u16 = (at: number) => order === "MM" ? tiff.readUInt16BE(at) : tiff.readUInt16LE(at);
    const u32 = (at: number) => order === "MM" ? tiff.readUInt32BE(at) : tiff.readUInt32LE(at);
    const allowed = (ifd: number, check: (tag: number, entry: number) => boolean) => {
      const count = u16(ifd);
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (!check(u16(entry), entry)) return false;
      }
      return u32(ifd + 2 + count * 12) === 0; // A second directory holds a thumbnail.
    };
    return allowed(u32(4), (tag, entry) => TECHNICAL_IFD0_TAGS.has(tag)
      || (tag === ORIENTATION && u16(entry + 8) === 1)
      || (tag === EXIF_IFD && allowed(u32(entry + 8), nested => TECHNICAL_EXIF_TAGS.has(nested))));
  } catch {
    return false; // Offsets outside the block.
  }
}

/** Safari's Photoshop block holds an empty caption record (0x0404) and its checksum (0x0425). */
function isEmptyPhotoshopBlock(block: Buffer) {
  const header = "Photoshop 3.0\0";
  if (block.toString("latin1", 0, header.length) !== header) return false;
  let at = header.length;
  while (at + 12 <= block.length) {
    if (block.toString("latin1", at, at + 4) !== "8BIM" || block.readUInt16BE(at + 6) !== 0) return false;
    const id = block.readUInt16BE(at + 4);
    const size = block.readUInt32BE(at + 8);
    if (!(id === 0x0404 && size === 0) && !(id === 0x0425 && size === 16)) return false;
    at += 12 + size;
  }
  return at === block.length;
}

export async function validAvatarPhoto(file: File) {
  try {
    return await inspectOptimisedPhoto(new Uint8Array(await file.arrayBuffer()), MAX_AVATAR_DIMENSION, true);
  } catch {
    return false;
  }
}

export async function checkNewListingPhotos(keys: string[], existing: string[] = []) {
  const previous = new Set(existing);
  for (const key of keys) {
    if (previous.has(key)) continue;
    const photo = await readListingPhoto(key);
    if (!photo.ok && photo.status !== 404) throw new Error("Could not check the uploaded photo.");
    if (!photo.ok || photo.headers.get("content-type") !== "image/jpeg"
      || Number(photo.headers.get("content-length")) > MAX_PHOTO_BYTES) {
      // Not awaited: Next copies fetch bodies, so cancelling one can wait forever.
      void photo.body?.cancel().catch(() => undefined);
      return false;
    }
    const reader = photo.body?.getReader();
    if (!reader) return false;
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_PHOTO_BYTES) {
        void reader.cancel().catch(() => undefined);
        return false;
      }
      parts.push(chunk.value);
    }
    try {
      if (!await inspectOptimisedPhoto(Buffer.concat(parts, size), MAX_LISTING_PHOTO_DIMENSION)) return false;
    } catch {
      return false;
    }
  }
  return true;
}
