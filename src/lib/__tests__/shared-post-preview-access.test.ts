import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import SharedPostPage, { generateMetadata } from "@/app/share/[kind]/[id]/page";
import { GET as cover } from "@/app/api/shared-cover/[id]/route";
import { GET as image } from "@/app/api/sharing/share/[kind]/[id]/[format]/route";

const { viewer, ready, readCover, readPost } = vi.hoisted(() => ({
  viewer: vi.fn(async (): Promise<{ id: string } | null> => null),
  ready: vi.fn(() => false),
  readCover: vi.fn(async () => null),
  readPost: vi.fn(),
}));

vi.mock("next/link", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/post-sharing", () => ({ SharePost: () => null, RequestPostInvitation: () => null }));
vi.mock("@/lib/session", () => ({ currentUser: viewer }));
vi.mock("@/lib/onboarding-progress", () => ({ onboardingReady: ready }));
vi.mock("@/lib/sharing-artwork", () => ({ readSharedCover: readCover, sharingIllustration: () => "/city-art.webp" }));
vi.mock("@/lib/shared-posts", () => ({
  loadSharedPost: readPost,
  parseSharedPostKind: (value: string) => value === "offer" || value === "search" ? value : null,
  memberPostPath: (kind: string, id: number) => kind === "offer" ? `/listing/${id}` : `/requests/${id}`,
  sharedPostPath: (kind: string, id: number) => `/share/${kind}/${id}`,
}));

const searchParams = Promise.resolve({});

beforeEach(() => vi.clearAllMocks());

it.each(["offer", "search"])("serves a limited shared %s preview without signing in when the public projection exists", async kind => {
  readPost.mockResolvedValue({
    title: "Test public preview", place: "Lisbon", city: "Lisbon", country: "PT", type: "Entire home",
    dates: "March 2027", duration: "30 nights", price: "€950 / month", people: null, qualification: null,
    swap: false, cover: null, version: 1,
  });
  const params = Promise.resolve({ kind, id: "12" });
  const { title, description, openGraph } = await generateMetadata({ params, searchParams });
  expect(title).toBe(kind === "offer" ? "My home in Lisbon is available · SimbaCasa" : "I’m looking for a home in Lisbon · SimbaCasa");
  // The picture says where and when, so chats only show our name below it.
  expect(openGraph?.title).toBe("SimbaCasa");
  expect(description || openGraph?.description).toBeFalsy();
  const page = renderToStaticMarkup(await SharedPostPage({ params, searchParams }));
  expect(page).toContain("Lisbon");
  expect(page).toContain("March 2027");
  expect(page).toContain("Sign in");
  expect(page).not.toContain("950");
  expect(readPost).toHaveBeenCalledWith(kind, 12);
});

it.each([["offer", "/listing/12"], ["search", "/requests/12"]])("takes members from the shared %s link to the full post", async (kind, path) => {
  viewer.mockResolvedValueOnce({ id: "member" });
  ready.mockReturnValueOnce(true);
  await expect(SharedPostPage({ params: Promise.resolve({ kind, id: "12" }), searchParams })).rejects.toMatchObject({ digest: expect.stringContaining(`;${path};`) });
  expect(readPost).not.toHaveBeenCalled();
});

it("shows people who are still joining the public page", async () => {
  viewer.mockResolvedValueOnce({ id: "applicant" });
  readPost.mockResolvedValue({ title: "Loft", place: "Lisbon", city: "Lisbon", country: "PT", dates: "March 2027", cover: null, version: 1 });
  expect(renderToStaticMarkup(await SharedPostPage({ params: Promise.resolve({ kind: "offer", id: "12" }), searchParams }))).toContain("Finish joining");
});

it("shows the chosen sky in the link preview and ignores unknown ones", async () => {
  readPost.mockResolvedValue({ title: "Test public preview", place: "Lisbon", city: "Lisbon", country: "PT", dates: "March 2027", version: 1 });
  const params = Promise.resolve({ kind: "offer", id: "12" });
  const picture = async (sky?: string) => JSON.stringify((await generateMetadata({ params, searchParams: Promise.resolve({ sky }) })).openGraph?.images);
  expect(await picture("sunrise")).toContain("sky=sunrise");
  expect(await picture("day")).toContain("sky=day");
  expect(await picture("night")).toContain("sky=plain");
  expect(await picture()).toContain("sky=plain");
});

it.each(["offer", "search"])("withholds the shared %s page, metadata and branded image when sharing is off", async kind => {
  readPost.mockResolvedValue(null);
  const params = Promise.resolve({ kind, id: "12", format: "landscape" });
  expect((await generateMetadata({ params, searchParams })).openGraph?.title).toBe("This post is no longer available");
  expect(renderToStaticMarkup(await SharedPostPage({ params, searchParams }))).toContain("This post is no\u00a0longer available.");
  expect((await image(new Request("http://localhost/"), { params })).status).toBe(404);
});

it("withholds the shared cover when the opt-in lookup returns no photograph", async () => {
  const response = await cover(new Request("http://localhost/"), { params: Promise.resolve({ id: "12" }) });
  expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});
