import { describe, expect, it, vi } from "vitest";
import { noticeGlobePreviewIds } from "@/lib/noticeglobe-preview-policy";
import { GET as listingPhoto } from "@/app/api/photos/listing/[...key]/route";

const auth = vi.hoisted(() => ({ user: vi.fn(), photo: vi.fn() }));
vi.mock("@/lib/session", () => ({ requireUser: auth.user, authErrorResponse: () => null }));
vi.mock("@/lib/photos", async original => ({
  ...await original<typeof import("@/lib/photos")>(),
  readListingPhoto: auth.photo,
}));

describe("signed-out NoticeGlobe previews and photo privacy", () => {
  it("shares the ten most recent posts across both tabs even when IDs overlap", () => {
    const homes = Array.from({ length: 10 }, (_, id) => ({ id, kind: "home" as const, at: id * 2 }));
    const searches = Array.from({ length: 10 }, (_, id) => ({ id, kind: "search" as const, at: id * 2 + 1 }));
    const selected = noticeGlobePreviewIds([...homes, ...searches]);

    expect(selected.size).toBe(10);
    expect(homes.filter(post => selected.has(`home:${post.id}`)).map(post => post.id)).toEqual([5, 6, 7, 8, 9]);
    expect(searches.filter(post => selected.has(`search:${post.id}`)).map(post => post.id)).toEqual([5, 6, 7, 8, 9]);
    expect(noticeGlobePreviewIds([...searches, ...homes])).toEqual(selected);
  });

  it("never serves another person's listing photo to a pre-activation account", async () => {
    auth.user.mockResolvedValue({ id: "applicant", memberStatus: "pending", isBanned: false });
    const key = ["uploads", "other-member", "12345678-1234-1234-1234-123456789abc.jpg"];
    const response = await listingPhoto(new Request(`http://localhost/api/photos/listing/${key.join("/")}?preview=old-grant`),
      { params: Promise.resolve({ key }) });
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(auth.photo).not.toHaveBeenCalled();
  });
});
