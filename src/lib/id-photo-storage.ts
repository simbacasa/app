import { createHash } from "node:crypto";
import { lstat, mkdir, open, realpath, stat, unlink, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import {
  createUploadUrl, deletePhoto, idCheckKey, isLocalIdPhotoKey, objectSize, readPrivatePhoto,
  type PhotoType,
} from "./photos";
import { MAX_ID_PHOTO_BYTES } from "./id-check-policy";

export const ID_UPLOAD_UNAVAILABLE = "ID upload isn't available right now.";

export class IdStorageUnavailableError extends Error {
  constructor() { super(ID_UPLOAD_UNAVAILABLE); }
}

export function localIdStoreEnabled(): boolean {
  return process.env.NODE_ENV === "development"
    && process.env.VERCEL_ENV !== "production"
    && process.env.APP_ENV !== "production"
    && process.env.ID_PHOTOS_LOCAL_DISK === "true";
}

function privateR2Bucket(): string | null {
  const bucket = process.env.R2_ID_BUCKET;
  const publicBucket = process.env.R2_BUCKET;
  if (!bucket || !/^[a-z0-9][a-z0-9-]+[a-z0-9]$/.test(bucket)
    || bucket === publicBucket?.trim().toLowerCase()
    || !process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) return null;
  return bucket;
}

export function idPhotoUploadsAvailable(): boolean {
  // Hosted collection is on hold pending approval of a lawful verification route.
  return localIdStoreEnabled() || (process.env.NODE_ENV === "test" && privateR2Bucket() !== null);
}

function bucketFor(key: string): string {
  const bucket = privateR2Bucket();
  if (!bucket || !/^id-checks\/(?:[A-Za-z0-9_-]{1,64}\/)?[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(key)) {
    throw new IdStorageUnavailableError();
  }
  return bucket;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const directory = () => join(tmpdir(), `simbacasa-id-${process.getuid?.() ?? "user"}-${hash(process.cwd()).slice(0, 20)}`);
async function diskPath(key: string, create = false): Promise<string> {
  if (!localIdStoreEnabled() || !isLocalIdPhotoKey(key)) throw new IdStorageUnavailableError();
  const root = directory();
  if (create) await mkdir(root, { recursive: true, mode: 0o700 });
  const dir = await lstat(root);
  const canonicalRoot = await realpath(root);
  const fromPublic = relative(await realpath("public"), canonicalRoot);
  if (!dir.isDirectory() || (dir.mode & 0o077) !== 0
    || (process.getuid && dir.uid !== process.getuid())
    || (!isAbsolute(fromPublic) && !fromPublic.startsWith(`..${sep}`) && fromPublic !== "..")) {
    throw new IdStorageUnavailableError();
  }
  return join(canonicalRoot, hash(key));
}

export async function createIdPhotoUpload(userId: string, contentType: PhotoType) {
  if (!idPhotoUploadsAvailable()) throw new IdStorageUnavailableError();
  const local = localIdStoreEnabled();
  const key = idCheckKey(userId, contentType, local);
  if (local) return { key, uploadUrl: `/api/id-check/upload?key=${encodeURIComponent(key)}` };
  return createUploadUrl(key, contentType, bucketFor(key));
}

export function idPhotoContentType(key: string): PhotoType | null {
  if (key.endsWith(".jpg")) return "image/jpeg";
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".webp")) return "image/webp";
  return null;
}

const fileError = (error: unknown, code: string) =>
  error instanceof Error && "code" in error && error.code === code;

export async function writeLocalIdPhoto(key: string, request: Request): Promise<boolean> {
  if (!localIdStoreEnabled() || !isLocalIdPhotoKey(key)) throw new IdStorageUnavailableError();
  if (!request.body) return false;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ID_PHOTO_BYTES) {
        await reader.cancel();
        return false;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) return false;
  await writeFile(await diskPath(key, true), Buffer.concat(chunks, size), { flag: "wx", mode: 0o600 });
  return true;
}

export async function idPhotoSize(key: string): Promise<number | null> {
  if (!isLocalIdPhotoKey(key)) return objectSize(key, bucketFor(key));
  try {
    return (await stat(await diskPath(key))).size;
  } catch (error) {
    if (fileError(error, "ENOENT")) return null;
    throw error;
  }
}

export async function deleteIdPhoto(key: string): Promise<void> {
  if (!isLocalIdPhotoKey(key)) return deletePhoto(key, bucketFor(key));
  try {
    await unlink(await diskPath(key));
  } catch (error) {
    if (!fileError(error, "ENOENT")) throw error;
  }
}

export async function openIdPhoto(key: string): Promise<ReadableStream<Uint8Array> | Blob | null> {
  if (!isLocalIdPhotoKey(key)) return (await readPrivatePhoto(key, bucketFor(key)))?.body ?? null;
  try {
    const file = await open(await diskPath(key), constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      return new Blob([new Uint8Array(await file.readFile())]);
    } finally {
      await file.close();
    }
  } catch (error) {
    if (fileError(error, "ENOENT")) return null;
    throw error;
  }
}
