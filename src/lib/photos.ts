/**
 * Photo uploads: the browser PUTs directly to R2 using a presigned URL, so the
 * image bytes never pass through the Worker (which has tight CPU and body
 * limits, and would burn request time proxying them).
 *
 * R2 speaks the S3 API — an interface standard, not an Amazon service. There
 * is no AWS account involved; `aws4fetch` is a ~4 KB signer for that format.
 */
import { AwsClient } from "aws4fetch";
import { requireEnv } from "./env";

export const MAX_PHOTOS_PER_LISTING = 12;
export const MAX_ORIGINAL_PHOTO_BYTES = 20 * 1024 * 1024;
export const MAX_LISTING_PHOTO_DIMENSION = 1920;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoType = (typeof ALLOWED_PHOTO_TYPES)[number];

/** Presigned URLs are bearer tokens: keep the window short. */
const UPLOAD_URL_TTL_SECONDS = 600; // 10 minutes

export function isAllowedPhotoType(type: string): type is PhotoType {
  return (ALLOWED_PHOTO_TYPES as readonly string[]).includes(type);
}

const EXTENSION: Record<PhotoType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function listingUploadKey(userId: string): string {
  if (!SAFE_USER_ID.test(userId)) throw new Error("Unexpected account id for a photo upload.");
  return `uploads/${userId}/${crypto.randomUUID()}.jpg`;
}

export const OFFER_PHOTO_REQUIRED = "Add at least one photo of your home before publishing.";

export function listingPhotoError(keys: string[], userId: string, existing: string[] = [], allowEmpty = false): string | null {
  if (!allowEmpty && keys.length === 0) return OFFER_PHOTO_REQUIRED;
  if (new Set(keys).size !== keys.length) return "Each photo can appear only once.";
  if (keys.length > MAX_PHOTOS_PER_LISTING &&
      (keys.length > existing.length || keys.some((key) => !existing.includes(key)))) {
    return `Add up to ${MAX_PHOTOS_PER_LISTING} photos.`;
  }
  if (keys.some((key) => !existing.includes(key) && !isOwnListingUpload(key, userId))) {
    return "Upload your photos again before saving this post.";
  }
  return null;
}

/** Was this key issued to this member by listingUploadKey()? */
export function isOwnListingUpload(key: string, userId: string) {
  const prefix = `uploads/${userId}/`;
  return key.startsWith(prefix) && /^[0-9a-f-]{36}\.jpg$/.test(key.slice(prefix.length));
}

/** Opaque, unguessable object key. Listing id is a prefix so cleanup is easy. */
export function photoKey(listingId: number, contentType: PhotoType): string {
  return `listings/${listingId}/${crypto.randomUUID()}.${EXTENSION[contentType]}`;
}

/**
 * A URL the browser can PUT one photo to.
 *
 * Content-Type is pinned into the signature: if the browser sends a different
 * one, R2 rejects it with SignatureDoesNotMatch. The client must send exactly
 * the type it declared here.
 */
export async function createUploadUrl(
  key: string,
  contentType: PhotoType,
  bucket: string = requireEnv("R2_BUCKET"),
): Promise<{ uploadUrl: string; key: string }> {
  if (isIdPhotoKey(key) && (isLocalIdPhotoKey(key) || bucket === process.env.R2_BUCKET
    || bucket !== process.env.R2_ID_BUCKET)) {
    throw new Error("ID uploads require a separate private bucket.");
  }
  const url = new URL(objectUrl(bucket, key));
  url.searchParams.set("X-Amz-Expires", String(UPLOAD_URL_TTL_SECONDS));

  const signed = await r2Client().sign(new Request(url, { method: "PUT" }), {
    aws: { signQuery: true },
    headers: { "Content-Type": contentType },
  });

  return { uploadUrl: signed.url, key };
}

/**
 * Public URL for a stored photo.
 *
 * `width` requests a resize through Cloudflare Image Transformations, which is
 * only available on a custom domain attached to a Cloudflare zone — the free
 * `*.r2.dev` development URL returns 404 for /cdn-cgi/image paths. So we fall
 * back to the full-size original there rather than serving broken images.
 *
 * Uploads are already downscaled to 1920px in the browser, so full-size is
 * acceptable; transformations are a bandwidth optimisation, not a requirement.
 * Point NEXT_PUBLIC_PHOTOS_BASE_URL at a custom domain to enable them. Note
 * only 5,000 unique (image, size) pairs per month are free, so stick to the
 * three widths below rather than passing arbitrary ones.
 */
export function photoUrl(key: string, width?: 400 | 800 | 1600): string {
  if (isIdPhotoKey(key)) throw new Error("ID photos have no public URL.");
  // Staging fixtures use bundled JPEGs. Uploaded photos retain their existing storage path.
  if ((process.env.NODE_ENV !== "production" || process.env.APP_ENV === "staging" || process.env.VERCEL_ENV === "preview")
    && /^samples\/homes\/(altbau|shared|studio|garden|parquet|compact|courtyard|lisbon|copenhagen|vienna|paris|barcelona|amsterdam|london|rome|newyork|mexico|capetown|tokyo)-(main|second|kitchen|bath)\.jpg$/.test(key)) return `/${key}`;
  if (isListingPhotoKey(key)) {
    const path = `/api/photos/listing/${key.split("/").map(encodeURIComponent).join("/")}`;
    return width === 400 || width === 800 ? `${path}?width=${width}` : path;
  }
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? "").replace(/\/$/, "");
  const canTransform = !base.includes(".r2.dev");
  if (!width || !canTransform) return `${base}/${key}`;
  return `${base}/cdn-cgi/image/width=${width},quality=82,format=auto/${key}`;
}

/** The smaller sizes of a listing photo that pages ask for. */
export const LISTING_PHOTO_WIDTHS = [400, 800] as const;
export type ListingPhotoWidth = (typeof LISTING_PHOTO_WIDTHS)[number];

/** Smaller copies are kept beside the uploads, and deletePhoto() removes them with the original. */
const resizedPhotoKey = (key: string, width: ListingPhotoWidth) => `resized/${width}/${key}`;

/**
 * Delete a photo from R2, over the S3 API, with its smaller copies.
 *
 * There is no Workers binding here — the app runs on Vercel — so deletes go
 * through the same signed-request path as uploads.
 */
export async function deletePhoto(key: string, bucket: string = requireEnv("R2_BUCKET")): Promise<void> {
  // Copies first: if one fails, the original is still there and the whole delete is tried again.
  if (isListingPhotoKey(key)) {
    await Promise.all(LISTING_PHOTO_WIDTHS.map(width => deleteObject(resizedPhotoKey(key, width), bucket)));
  }
  await deleteObject(key, bucket);
}

async function deleteObject(key: string, bucket: string): Promise<void> {
  const response = await r2Client().fetch(objectUrl(bucket, key), { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Could not delete photo ${key}: ${response.status}`);
  }
}

/** Every photo members have uploaded for a listing or draft, whether or not something still uses it. */
export async function* storedListingUploads(bucket: string = requireEnv("R2_BUCKET")) {
  let after: string | undefined;
  do {
    const url = new URL(objectUrl(bucket, ""));
    url.searchParams.set("list-type", "2");
    url.searchParams.set("prefix", "uploads/");
    if (after) url.searchParams.set("start-after", after);
    const response = await r2Client().fetch(url);
    if (!response.ok) throw new Error(`Could not list stored photos: ${response.status}`);
    const xml = await response.text();
    after = undefined;
    for (const [, entry] of xml.matchAll(/<Contents>([^]*?)<\/Contents>/g)) {
      const key = /<Key>(.*?)<\/Key>/.exec(entry)?.[1];
      const uploaded = /<LastModified>(.*?)<\/LastModified>/.exec(entry)?.[1];
      if (!key || !uploaded) continue;
      after = key;
      const owner = /^uploads\/([A-Za-z0-9_-]+)\/[0-9a-f-]{36}\.jpg$/.exec(key)?.[1];
      if (owner) yield { key, owner, uploadedAt: new Date(uploaded) };
    }
    if (!/<IsTruncated>true<\/IsTruncated>/.test(xml)) after = undefined;
  } while (after);
}

export function isListingPhotoKey(key: string) {
  return /^(?:uploads\/[A-Za-z0-9_-]+|listings\/\d+)\/[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp)$/i.test(key);
}

export async function readListingPhoto(key: string) {
  if (!isListingPhotoKey(key)) throw new Error("Invalid listing photo key");
  return r2Client().fetch(objectUrl(requireEnv("R2_BUCKET"), key));
}

/** The stored smaller copy, or null if nobody has asked for this size yet. */
export async function readResizedPhoto(key: string, width: ListingPhotoWidth): Promise<Response | null> {
  if (!isListingPhotoKey(key)) throw new Error("Invalid listing photo key");
  const response = await r2Client().fetch(objectUrl(requireEnv("R2_BUCKET"), resizedPhotoKey(key, width)));
  if (response.ok) return response;
  // Read the short error to free the connection. Next copies fetch bodies, so cancelling one can wait forever.
  await response.arrayBuffer();
  return null;
}

export async function storeResizedPhoto(key: string, width: ListingPhotoWidth, image: Uint8Array<ArrayBuffer>) {
  if (!isListingPhotoKey(key)) throw new Error("Invalid listing photo key");
  const bucket = requireEnv("R2_BUCKET");
  const copy = resizedPhotoKey(key, width);
  const stored = await r2Client().fetch(objectUrl(bucket, copy), {
    method: "PUT", headers: { "Content-Type": "image/webp" }, body: image,
  });
  if (!stored.ok) throw new Error(`Could not store a smaller photo: ${stored.status}`);
  // The original may have been deleted while this copy was being made.
  if (await objectSize(key, bucket) === null) await deleteObject(copy, bucket);
}

function r2Client(): AwsClient {
  return new AwsClient({
    accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
    secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
}

function objectUrl(bucket: string, key: string): string {
  return `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${bucket}/${key}`;
}

/* ------------------------------------------------------------- ID checks */

export function isIdPhotoKey(key: string): boolean {
  return key.startsWith("id-checks/") || isLocalIdPhotoKey(key);
}

export function isLocalIdPhotoKey(key: string): boolean {
  return key.startsWith("id-checks-local/");
}

/** Account ids are letters, digits, "_" and "-"; anything else is refused rather than escaped. */
const SAFE_USER_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * An ID photo's key names the person it was issued to, so a submission can
 * only use photos its own sender uploaded: id-checks/<user id>/<random>.jpg
 */
export function idCheckKey(userId: string, contentType: PhotoType, local = false): string {
  if (!SAFE_USER_ID.test(userId)) throw new Error("Unexpected account id for an ID upload.");
  return `${local ? "id-checks-local" : "id-checks"}/${userId}/${crypto.randomUUID()}.${EXTENSION[contentType]}`;
}

/** Was this key issued to this person by idCheckKey()? */
export function isOwnIdCheckKey(userId: string, key: string): boolean {
  if (!SAFE_USER_ID.test(userId)) return false;
  const prefix = `${isLocalIdPhotoKey(key) ? "id-checks-local" : "id-checks"}/${userId}/`;
  return key.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(key.slice(prefix.length));
}

/** Size in bytes of a stored object, or null if it isn't there. */
export async function objectSize(key: string, bucket: string): Promise<number | null> {
  const response = await r2Client().fetch(objectUrl(bucket, key), { method: "HEAD" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not check ${key}: ${response.status}`);
  return Number(response.headers.get("content-length") ?? 0);
}

/** Server-side read for the authenticated admin photo route. */
export async function readPrivatePhoto(key: string, bucket: string): Promise<Response | null> {
  const response = await r2Client().fetch(objectUrl(bucket, key), { method: "GET", redirect: "error" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not read the private photo: ${response.status}`);
  return response;
}
