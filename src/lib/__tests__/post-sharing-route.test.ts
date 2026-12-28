import { beforeEach, expect, it, vi } from "vitest";
import { PUT } from "@/app/api/post-sharing/[kind]/[id]/route";

const { save, member } = vi.hoisted(() => ({ save: vi.fn(async () => true), member: vi.fn(async () => ({ id: "owner" })) }));
vi.mock("@/lib/session", () => ({
  requireActivatedMember: member,
  authErrorResponse: (error: unknown) => (error as Error).message === "signed out" ? new Response(null, { status: 401 }) : null,
}));
vi.mock("@/lib/shared-posts", () => ({
  parseSharedPostKind: (value: string) => value === "offer" || value === "search" ? value : null,
  setPublicSharing: save,
}));

const put = (kind: string, id: string, body: unknown) => PUT(
  new Request("http://localhost/", { method: "PUT", body: JSON.stringify(body) }), { params: Promise.resolve({ kind, id }) });

beforeEach(() => vi.clearAllMocks());

it("saves the owner's choice for a home or a search", async () => {
  expect((await put("offer", "12", { isPublic: true })).status).toBe(200);
  expect(save).toHaveBeenLastCalledWith("offer", 12, "owner", true);
  expect((await put("search", "7", { isPublic: false })).status).toBe(200);
  expect(save).toHaveBeenLastCalledWith("search", 7, "owner", false);
});

it("changes nothing without a clear choice, a valid post or a signed-in member", async () => {
  expect((await put("offer", "12", {})).status).toBe(400);
  expect((await put("offer", "12", { isPublic: "yes" })).status).toBe(400);
  expect((await put("member", "12", { isPublic: true })).status).toBe(404);
  expect((await put("offer", "1e2", { isPublic: true })).status).toBe(404);
  member.mockRejectedValueOnce(new Error("signed out"));
  expect((await put("offer", "12", { isPublic: true })).status).toBe(401);
  expect(save).not.toHaveBeenCalled();
});

it("answers not found for someone else's post", async () => {
  save.mockResolvedValueOnce(false);
  expect((await put("offer", "12", { isPublic: true })).status).toBe(404);
});
