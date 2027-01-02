import sharp from "sharp";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), visible: vi.fn(), later: [] as (() => Promise<unknown>)[] }));
vi.mock("next/server", () => ({ after: (work: () => Promise<unknown>) => { mocks.later.push(work); } }));
vi.mock("@/lib/session", () => ({ requireUser: mocks.user, authErrorResponse: () => null }));
vi.mock("@/db", () => ({ getDb: () => ({ select: () => ({ from: () => ({ innerJoin: () => ({ where: () => ({ limit: mocks.visible }) }) }) }) }) }));

import { GET } from "@/app/api/photos/listing/[...key]/route";
import { deletePhoto } from "../photos";
import { prepareSmallerPhotos } from "../smaller-photos";

const key = "uploads/u_anna/12345678-1234-4234-8234-123456789abc.jpg";
const copy = `resized/800/${key}`;
const files = new Map<string, { body: Uint8Array<ArrayBuffer>; type: string }>();
const calls: string[] = [];
let refuse: string | null = null;

const view = (width = "800") => GET(new Request(`https://simbacasa.example/api/photos/listing/${key}?width=${width}`), { params: Promise.resolve({ key: key.split("/") }) });
const finish = async () => { for (const work of mocks.later.splice(0)) await work(); };

beforeEach(async () => {
  for (const name of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ACCOUNT_ID"]) vi.stubEnv(name, "test");
  vi.stubEnv("R2_BUCKET", "photos");
  files.clear(); calls.length = 0; mocks.later.length = 0; refuse = null;
  files.set(key, { type: "image/jpeg", body: new Uint8Array(await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#a63" } }).jpeg().toBuffer()) });
  mocks.user.mockResolvedValue({ id: "u_anna", isBanned: false });
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const request = new Request(input, init);
    const path = decodeURIComponent(new URL(request.url).pathname).replace("/photos/", "");
    calls.push(`${request.method} ${path}`);
    if (refuse && `${request.method} ${path}`.startsWith(refuse)) return new Response(null, { status: 403 });
    if (request.method === "PUT") files.set(path, { type: request.headers.get("content-type")!, body: new Uint8Array(await request.arrayBuffer()) });
    if (request.method === "DELETE") files.delete(path);
    if (request.method === "PUT" || request.method === "DELETE") return new Response(null, { status: 200 });
    const file = files.get(path);
    if (!file) return new Response(null, { status: 404 });
    return new Response(request.method === "HEAD" ? null : file.body, { headers: { "content-type": file.type, "content-length": String(file.body.length) } });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("makes a smaller photo once and serves the same one afterwards", async () => {
  const first = new Uint8Array(await (await view()).arrayBuffer());
  await finish();
  expect((await sharp(first).metadata()).width).toBe(800);
  calls.length = 0;
  const second = await view();
  expect(new Uint8Array(await second.arrayBuffer())).toEqual(first);
  expect(second.headers.get("content-type")).toBe("image/webp");
  expect(second.headers.get("cache-control")).toBe("private, max-age=3600");
  expect(calls).toEqual([`GET ${copy}`]);
});

it("checks access before a stored copy is served", async () => {
  await view(); await finish(); calls.length = 0;
  mocks.user.mockResolvedValue({ id: "u_other", isBanned: true });
  const refused = await view();
  expect(refused.status).toBe(403);
  expect(refused.headers.get("cache-control")).toBe("private, no-store");
  mocks.user.mockResolvedValue({ id: "u_other", isBanned: false });
  expect((await view()).status).toBe(404);
  expect(calls).toEqual([]);
});

it("still shows the photo when the copy can't be stored", async () => {
  refuse = "PUT";
  expect((await view()).status).toBe(200);
  await finish();
  expect(files.has(copy)).toBe(false);
});

it("deletes the smaller photos with the original", async () => {
  await view("400"); await view(); await finish();
  expect(files.size).toBe(3);
  await deletePhoto(key);
  expect(files.size).toBe(0);
});

it("keeps the original when a smaller photo can't be deleted, so the delete is tried again", async () => {
  await view(); await finish();
  refuse = "DELETE resized/";
  await expect(deletePhoto(key)).rejects.toThrow();
  expect(files.has(key)).toBe(true);
});

it("leaves no copy behind when the photo is deleted while one is being made", async () => {
  await view();
  await deletePhoto(key);
  await finish();
  expect(files.size).toBe(0);
});

it("has the smaller copies of new photos ready before anyone opens them", async () => {
  const older = key.replace("789abc", "789abd");
  files.set(older, files.get(key)!);
  await prepareSmallerPhotos([older, key], [older]);
  expect([...files.keys()].filter(name => name.startsWith("resized/")).sort()).toEqual([`resized/400/${key}`, copy]);
  calls.length = 0;
  expect((await sharp(new Uint8Array(await (await view()).arrayBuffer())).metadata()).width).toBe(800);
  expect(calls).toEqual([`GET ${copy}`]);
});

it("doesn't mind a photo that is gone while preparing copies", async () => {
  files.delete(key);
  await prepareSmallerPhotos([key]);
  expect(files.size).toBe(0);
});
