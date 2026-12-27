import sharp from "sharp";
import { MAX_LISTING_PHOTO_DIMENSION, MAX_PHOTO_BYTES, readListingPhoto } from "./photos";

const MAX_AVATAR_DIMENSION = 512;

export async function inspectOptimisedPhoto(bytes: Uint8Array, maxDimension: number, square = false) {
  const image = sharp(bytes, { limitInputPixels: maxDimension ** 2, failOn: "warning" });
  const { format, width, height, exif, iptc, xmp } = await image.metadata();
  if (format !== "jpeg" || !width || !height || Math.max(width, height) > maxDimension
    || (square && width !== height) || exif || iptc || xmp) return false;
  await image.stats(); // Decode the pixels too, so a valid header alone does not pass.
  return true;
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
    if (!photo.ok && photo.status !== 404) throw new Error("Could not check the uploaded photograph.");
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
