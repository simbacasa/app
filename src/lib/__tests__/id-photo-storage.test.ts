import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createIdPhotoUpload, deleteIdPhoto, idPhotoSize, idPhotoUploadsAvailable,
  localIdStoreEnabled, openIdPhoto, writeLocalIdPhoto,
} from "../id-photo-storage";
import { idCheckKey, photoUrl } from "../photos";

afterEach(() => vi.unstubAllEnvs());

describe("private ID photo storage", () => {
  it("never builds a public photo URL for either storage kind", () => {
    vi.stubEnv("NEXT_PUBLIC_PHOTOS_BASE_URL", "https://photos.example.test");
    for (const local of [false, true]) {
      const key = idCheckKey("u_anna", "image/jpeg", local);
      expect(() => photoUrl(key)).toThrow(/no public URL/);
    }
    expect(photoUrl("listings/1/photo.jpg")).toBe("https://photos.example.test/listings/1/photo.jpg");
  });

  it("ignores the local-store flag in production and rejects local reads or writes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ID_PHOTOS_LOCAL_DISK", "true");
    vi.stubEnv("R2_ID_BUCKET", "");
    vi.stubEnv("R2_BUCKET", "photos");
    const key = idCheckKey("u_anna", "image/jpeg", true);
    expect(localIdStoreEnabled()).toBe(false);
    expect(idPhotoUploadsAvailable()).toBe(false);
    await expect(createIdPhotoUpload("u_anna", "image/jpeg")).rejects.toThrow(/isn't available/);
    await expect(openIdPhoto(key)).rejects.toThrow(/isn't available/);
    await expect(writeLocalIdPhoto(key, new Request("http://localhost", { method: "PUT", body: "fake" })))
      .rejects.toThrow(/isn't available/);
  });

  it("issues hosted upload URLs only for a separate private bucket", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("R2_BUCKET", "photos");
    vi.stubEnv("R2_ID_BUCKET", "private-ids");
    vi.stubEnv("R2_ACCOUNT_ID", "synthetic");
    vi.stubEnv("R2_ACCESS_KEY_ID", "synthetic");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "synthetic");
    expect(idPhotoUploadsAvailable()).toBe(true);
    const { key, uploadUrl } = await createIdPhotoUpload("u_anna", "image/jpeg");
    expect(key).toMatch(/^id-checks\/u_anna\//);
    expect(uploadUrl).toContain("private-ids");
    vi.stubEnv("R2_ID_BUCKET", "photos");
    expect(idPhotoUploadsAvailable()).toBe(false);
    await expect(createIdPhotoUpload("u_anna", "image/jpeg")).rejects.toThrow(/isn't available/);
  });

  it("allows explicit development storage without generating any public URL", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("ID_PHOTOS_LOCAL_DISK", "true");
    const { key, uploadUrl } = await createIdPhotoUpload("u_anna", "image/jpeg");
    expect(uploadUrl).toMatch(/^\/api\/id-check\/upload\?/);
    const request = new Request("http://localhost", { method: "PUT", body: "fake test bytes" });
    try {
      expect(await writeLocalIdPhoto(key, request)).toBe(true);
      expect(await idPhotoSize(key)).toBe(15);
      const photo = await openIdPhoto(key);
      expect(await new Response(photo).text()).toBe("fake test bytes");
    } finally {
      await deleteIdPhoto(key);
    }
    expect(await idPhotoSize(key)).toBeNull();
  });
});
