import { createHmac, timingSafeEqual } from "node:crypto";
import { requireEnv } from "@/lib/env";

const ttl = 60 * 60 * 1000;

function signature(viewerId: string, key: string, expires: number) {
  return createHmac("sha256", requireEnv("BETTER_AUTH_SECRET"))
    .update(JSON.stringify(["noticeglobe-preview-photo", viewerId, key, expires]))
    .digest();
}

export function previewPhotoGrant(viewerId: string, key: string, now = Date.now()) {
  const expires = now + ttl;
  return `${expires}.${signature(viewerId, key, expires).toString("hex")}`;
}

export function hasPreviewPhotoGrant(grant: string | null, viewerId: string, key: string, now = Date.now()) {
  if (!grant || !/^\d{13}\.[a-f0-9]{64}$/.test(grant)) return false;
  const [stamp, digest] = grant.split(".");
  const expires = Number(stamp);
  return expires > now && expires <= now + ttl
    && timingSafeEqual(Buffer.from(digest, "hex"), signature(viewerId, key, expires));
}
