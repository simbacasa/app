import { describe, expect, it } from "vitest";
import { listingPhotoError, listingUploadKey, MAX_PHOTOS_PER_LISTING } from "../photos";

describe("listing photographs", () => {
  const owner = "u_cleo";
  const keys = Array.from({ length: MAX_PHOTOS_PER_LISTING }, () => listingUploadKey(owner));
  it("accepts the minimum and maximum, and rejects duplicate or excess photos", () => {
    expect(listingPhotoError([], owner)).toBeTruthy();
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
