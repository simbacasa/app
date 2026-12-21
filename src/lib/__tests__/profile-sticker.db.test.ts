import { afterAll, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { stickerColours } from "../profile-sticker";

const db = hasTestDatabase ? testSql() : null;
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("assigns a persistent first-edition colour evenly with no profile input", async () => {
  const members = Array.from({ length: 12 }, (_, index) => `itest_first_edition_${index}`);
  for (const id of members) await createUser(db!, id);
  const rows = await db!`select id, profile_sticker from users where id in ${db!(members)}`;
  expect(rows).toHaveLength(12);
  for (const colour of Object.keys(stickerColours)) {
    expect(rows.filter(row => row.profile_sticker.colour === colour)).toHaveLength(2);
  }
  expect(rows.every(row => row.profile_sticker.pattern === "plain")).toBe(true);
  await db!`update users set name = 'Different name' where id = ${members[0]}`;
  expect(await db!`select id, profile_sticker from users where id = ${members[0]}`)
    .toEqual(rows.filter(row => row.id === members[0]));
});


const memberId = "itest_lion_portrait_save";
vi.mock("@/lib/session", () => ({
  requireUser: async () => ({ id: "itest_lion_portrait_save" }),
  authErrorResponse: () => undefined,
}));

it.skipIf(!hasTestDatabase)("saves and reloads every lion portrait in production mode without changing the sticker", async () => {
  const { PUT } = await import("@/app/api/profile/route");
  const { lionAvatarIds, lionAvatarUrl } = await import("../lion-avatars");
  await createUser(db!, memberId);
  const [original] = await db!`select profile_sticker from users where id = ${memberId}`;
  vi.stubEnv("NODE_ENV", "production");
  try {
    for (const avatarId of lionAvatarIds) {
      const response = await PUT(new Request("http://localhost/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ avatarId }),
      }));
      expect(response.status).toBe(200);
      const [reloaded] = await db!`select image, profile_sticker from users where id = ${memberId}`;
      expect(reloaded.image).toBe(lionAvatarUrl(avatarId));
      expect(reloaded.profile_sticker).toEqual(original.profile_sticker);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
