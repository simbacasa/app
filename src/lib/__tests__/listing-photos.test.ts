import { describe, expect, it } from "vitest";
import { OFFER_PHOTO_REQUIRED, listingPhotoError, listingUploadKey, MAX_PHOTOS_PER_LISTING } from "../photos";

describe("listing photographs", () => {
  const owner = "u_cleo";
  const keys = Array.from({ length: MAX_PHOTOS_PER_LISTING }, () => listingUploadKey(owner));
  it("requires a photograph for publication and rejects duplicate or excess photos", () => {
    expect(listingPhotoError([], owner)).toBe(OFFER_PHOTO_REQUIRED);
    expect(listingPhotoError([], owner, [], true)).toBeNull();
    expect(listingPhotoError(keys.slice(0, 1), owner)).toBeNull();
    expect(listingPhotoError(keys, owner)).toBeNull();
    expect(listingPhotoError([...keys, keys[0]], owner)).toBeTruthy();
    expect(listingPhotoError([...keys, listingUploadKey(owner)], owner)).toBeTruthy();
  });

  it("rejects newly attached photos from another account", () => {
    expect(listingPhotoError([listingUploadKey("u_anna")], owner)).toBeTruthy();
  });

  it("lets owners reorder or remove existing photos on listings above the limit", () => {
    const existing = Array.from({ length: 14 }, (_, index) => `uploads/legacy-${index}.jpg`);
    expect(listingPhotoError([...existing].reverse(), owner, existing)).toBeNull();
    expect(listingPhotoError(existing.slice(1), owner, existing)).toBeNull();
  });
});
