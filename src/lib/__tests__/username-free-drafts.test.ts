import { beforeEach, expect, it, vi } from "vitest";
import { DELETE, GET, PUT } from "@/app/api/publishing/drafts/[id]/route";
import { publishingEntry } from "../publishing-entry";

const owner = {
  id: "draft-owner", memberStatus: "member", isBanned: false, idCheckStatus: "verified",
  onboardingCompletedAt: new Date(0), telegramId: 12345, telegramHandle: null,
};
const { readDraft, saveDraft, retireDraft } = vi.hoisted(() => ({
  readDraft: vi.fn(), saveDraft: vi.fn(), retireDraft: vi.fn(),
}));

vi.mock("../session", () => ({
  currentUser: async () => owner,
  requireApprovedMember: async () => owner,
  authErrorResponse: () => null,
  isMember: () => true,
  needsIdCheckToPublish: () => false,
}));
vi.mock("../account-drafts", async original => ({
  ...await original<typeof import("../account-drafts")>(),
  getAccountDraft: readDraft, saveAccountDraft: saveDraft, retireAccountDraft: retireDraft,
}));
vi.mock("@/db", () => ({ getDb: () => ({}) }));
vi.mock("../publishing-rights", async original => ({
  ...await original<typeof import("../publishing-rights")>(), hasActiveMembership: async () => false,
}));
vi.mock("../post-limits", async original => ({
  ...await original<typeof import("../post-limits")>(), countActiveOffers: async () => 0, countActiveSearches: async () => 0,
}));
vi.mock("../search-alert-settings", () => ({ searchAlertOptions: async () => ({}) }));
vi.mock("../swap", () => ({ ownPublishedPlaces: async () => [] }));

beforeEach(() => vi.resetAllMocks());

it.each([["offer", "/new"], ["search", "/requests/new"]] as const)(
  "creates, opens, edits and deletes a %s draft without a Telegram username",
  async (kind, path) => {
    const id = "40cea2b6-dc4e-4e16-bc4e-f189ed8a7516";
    const url = `https://staging.simbacasa.com/api/publishing/drafts/${id}`;
    const context = { params: Promise.resolve({ id }) };
    const write = (version: number, snapshot: object) => PUT(new Request(url, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, version, snapshot }),
    }), context);
    const snapshot = kind === "offer" ? { title: "Unfinished offer" } : { note: "Unfinished search" };

    expect(await publishingEntry(kind, {})).toMatchObject({
      ready: { ownerId: owner.id, hasDirectContact: false, path },
    });
    saveDraft.mockResolvedValueOnce({ version: 1 }).mockResolvedValueOnce({ version: 2 });
    expect(await (await write(0, snapshot)).json()).toEqual({ id, version: 1 });
    expect(saveDraft).toHaveBeenLastCalledWith(owner.id, id, { kind, version: 0, snapshot });

    readDraft.mockResolvedValue({ id, version: 1, kind, snapshot });
    expect(await (await GET(new Request(url), context)).json()).toMatchObject({ version: 1, snapshot });
    expect(await publishingEntry(kind, { draft: id })).toMatchObject({
      ready: { hasDirectContact: false, accountDraft: { id, version: 1, snapshot } },
    });

    const edited = { ...snapshot, city: "Berlin" };
    expect(await (await write(1, edited)).json()).toEqual({ id, version: 2 });
    expect(saveDraft).toHaveBeenLastCalledWith(owner.id, id, { kind, version: 1, snapshot: edited });

    retireDraft.mockResolvedValue(true);
    expect((await DELETE(new Request(`${url}?version=2`, { method: "DELETE" }), context)).status).toBe(200);
    expect(retireDraft).toHaveBeenCalledWith(owner.id, id, 2);
    readDraft.mockResolvedValue(undefined);
    expect((await GET(new Request(url), context)).status).toBe(404);
  },
);
