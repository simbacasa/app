import sharp from "sharp";
import { isListingPhotoKey, LISTING_PHOTO_WIDTHS, readListingPhoto, storeResizedPhoto, type ListingPhotoWidth } from "./photos";

/** A listing photo in one of the sizes pages ask for. */
export async function resizePhoto(source: ArrayBuffer, width: ListingPhotoWidth) {
  return new Uint8Array(await sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
    .resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer());
}

/** Makes the smaller copies of new photos right after saving, so nobody waits for them later. Without them the photo route still makes its own. */
export async function prepareSmallerPhotos(keys: readonly string[], existing: readonly string[] = []) {
  for (const key of keys) {
    if (existing.includes(key) || !isListingPhotoKey(key)) continue;
    try {
      const photo = await readListingPhoto(key);
      const source = await photo.arrayBuffer();
      if (photo.ok) await Promise.all(LISTING_PHOTO_WIDTHS.map(async width => storeResizedPhoto(key, width, await resizePhoto(source, width))));
    } catch {
      console.warn("Could not prepare smaller photos.");
    }
  }
}
