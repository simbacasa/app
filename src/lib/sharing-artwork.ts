import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { lionAvatarId, lionAvatarUrl } from "./lion-avatars";
import { isListingPhotoKey, MAX_PHOTO_BYTES, readListingPhoto, readPrivatePhoto } from "./photos";
import { sharedCoverKey } from "./shared-posts";
import type { PersonalArtwork } from "./sharing-paths";

export { genericSharingArtwork, sharingIllustration } from "./sharing-illustration";

export const publicAsset = (path: string) => readFile(join(process.cwd(), "public", path));

async function boundedImage(response: Response, max: number) {
  const length = Number(response.headers.get("content-length"));
  if (!response.ok || length > max || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return size ? Buffer.concat(chunks) : null;
}

export async function readSharedCover(id: number) {
  const key = await sharedCoverKey(id);
  if (!key) return null;
  if (isListingPhotoKey(key)) return boundedImage(await readListingPhoto(key), MAX_PHOTO_BYTES);
  if (process.env.NODE_ENV === "development" && /^samples\/homes\/(altbau|shared|studio|garden|parquet|compact|courtyard)-(main|second|kitchen|bath)\.jpg$/.test(key)) return publicAsset(key);
  return null;
}

function portraitKey(image: string) {
  const source = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? "").replace(/\/$/, "") + "/";
  const key = image.startsWith(source) ? image.slice(source.length) : "";
  return /^avatars\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/i.test(key) ? key : null;
}

function previewPortrait(image: string) {
  return process.env.NODE_ENV === "development" && /^\/samples\/portrait-(window|street|fridge)\.jpg$/.test(image);
}

export function personalArtworkOptions(image: string | null): PersonalArtwork[] {
  return image && lionAvatarId(image) ? ["lion"]
    : image && (portraitKey(image) || previewPortrait(image)) ? ["photo"] : [];
}

export async function readPersonalArtwork(image: string, selection: PersonalArtwork) {
  if (selection === "lion") {
    const lion = lionAvatarId(image);
    return lion ? publicAsset(lionAvatarUrl(lion)) : null;
  }
  if (previewPortrait(image)) return publicAsset(image);
  const key = portraitKey(image);
  const bucket = process.env.R2_BUCKET;
  if (!key || !bucket) return null;
  const object = await readPrivatePhoto(key, bucket);
  return object ? boundedImage(object, MAX_PHOTO_BYTES) : null;
}
