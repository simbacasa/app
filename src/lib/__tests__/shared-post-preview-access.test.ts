import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import SharedPostPage, { generateMetadata } from "@/app/share/[kind]/[id]/page";
import { GET as cover } from "@/app/api/shared-cover/[id]/route";
import { GET as image } from "@/app/api/sharing/share/[kind]/[id]/[format]/route";

const { viewer, readCover, readPost } = vi.hoisted(() => ({
  viewer: vi.fn(async () => null),
  readCover: vi.fn(async () => null),
  readPost: vi.fn(),
}));

vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/post-sharing", () => ({ SharePost: () => null, RequestPostInvitation: () => null }));
vi.mock("@/lib/session", () => ({ currentUser: viewer }));
vi.mock("@/lib/sharing-artwork", () => ({ readSharedCover: readCover, sharingIllustration: () => "/city-art.webp" }));
vi.mock("@/lib/shared-posts", () => ({
  loadSharedPost: readPost,
  parseSharedPostKind: (value: string) => value === "offer" || value === "search" ? value : null,
  memberPostPath: (kind: string, id: number) => kind === "offer" ? `/listing/${id}` : `/requests/${id}`,
  sharedPostPath: (kind: string, id: number) => `/share/${kind}/${id}`,
}));

beforeEach(() => vi.clearAllMocks());

it.each(["offer", "search"])("serves a limited shared %s preview without signing in when the public projection exists", async kind => {
  readPost.mockResolvedValue({
    title: "Test public preview", place: "Lisbon", city: "Lisbon", country: "PT", type: "Entire home",
    dates: "March 2027", duration: "30 nights", price: "€950 / month", people: null, qualification: null,
    swap: false, cover: null, version: 1,
  });
  const params = Promise.resolve({ kind, id: "12" });
  expect((await generateMetadata({ params })).openGraph?.title).toBe("Test public preview");
  const page = await SharedPostPage({ params });
  expect(renderToStaticMarkup(page)).toContain("Test public preview");
  expect(renderToStaticMarkup(page)).toContain("Sign in");
  expect(readPost).toHaveBeenCalledWith(kind, 12);
});

it.each(["offer", "search"])("withholds the shared %s page, metadata and branded image when sharing is off", async kind => {
  readPost.mockResolvedValue(null);
  const params = Promise.resolve({ kind, id: "12", format: "landscape" });
  expect((await generateMetadata({ params })).openGraph?.title).toBe("This post is no longer available");
  expect(renderToStaticMarkup(await SharedPostPage({ params }))).toContain("This post is no longer available.");
  expect((await image(new Request("http://localhost/"), { params })).status).toBe(404);
});

it("withholds the shared cover when the opt-in lookup returns no photograph", async () => {
  const response = await cover(new Request("http://localhost/"), { params: Promise.resolve({ id: "12" }) });
  expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});
