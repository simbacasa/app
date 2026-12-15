import { afterEach, describe, expect, it, vi } from "vitest";
import { noticeGlobePreviewIds } from "@/lib/noticeglobe-preview-policy";
import { hasPreviewPhotoGrant, previewPhotoGrant } from "@/lib/noticeglobe-preview-photo";

afterEach(() => vi.unstubAllEnvs());

describe("restricted NoticeGlobe previews", () => {
  it("shares the ten most recent posts across both tabs even when IDs overlap", () => {
    const homes = Array.from({ length: 10 }, (_, id) => ({ id, kind: "home" as const, at: id * 2 }));
    const searches = Array.from({ length: 10 }, (_, id) => ({ id, kind: "search" as const, at: id * 2 + 1 }));
    const selected = noticeGlobePreviewIds([...homes, ...searches]);

    expect(selected.size).toBe(10);
    expect(homes.filter(post => selected.has(`home:${post.id}`)).map(post => post.id)).toEqual([5, 6, 7, 8, 9]);
    expect(searches.filter(post => selected.has(`search:${post.id}`)).map(post => post.id)).toEqual([5, 6, 7, 8, 9]);
    expect(noticeGlobePreviewIds([...searches, ...homes])).toEqual(selected);
  });

  it("rejects direct photo access without a valid grant for this viewer and key", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
    const now = 1_800_000_000_000;
    const grant = previewPhotoGrant("viewer", "cover", now);
    expect(hasPreviewPhotoGrant(grant, "viewer", "cover", now)).toBe(true);
    expect(hasPreviewPhotoGrant(null, "viewer", "cover", now)).toBe(false);
    expect(hasPreviewPhotoGrant(grant, "other", "cover", now)).toBe(false);
    expect(hasPreviewPhotoGrant(grant, "viewer", "other", now)).toBe(false);
    expect(hasPreviewPhotoGrant(grant, "viewer", "cover", now + 3_600_000)).toBe(false);
  });
});
