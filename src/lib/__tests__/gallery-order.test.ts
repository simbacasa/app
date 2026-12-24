import { expect, it } from "vitest";
import { reorderGallery, retainedPhotoFramings } from "../property-details";

it("reorders only photographs after the cover", () => {
  const keys = ["cover", "room", "garden"];
  expect(reorderGallery(keys, 0, 2)).toBe(keys);
  expect(reorderGallery(keys, 2, 0)).toBe(keys);
  expect(reorderGallery(keys, 2, 1)).toEqual(["cover", "garden", "room"]);
});

it("keeps framing with each photo when the cover changes or is removed", () => {
  const room = { x: 25, y: 50 };
  const garden = { x: 50, y: 80 };
  const saved = retainedPhotoFramings(["room", "garden"], { garden }, room);
  expect(retainedPhotoFramings(["garden", "room"], saved)).toEqual({ garden, room });
  expect(retainedPhotoFramings(["garden"], saved)).toEqual({ garden });
  expect(retainedPhotoFramings(["garden", "room"], saved, null)).toEqual({ room });
});
