import { afterAll, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { legacyStickerColours, stickerFramePalette } from "../profile-sticker";

const db = hasTestDatabase ? testSql() : null;
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("assigns a persistent first-edition colour evenly with no profile input", async () => {
  const members = Array.from({ length: 12 }, (_, index) => `itest_first_edition_${index}`);
  for (const id of members) await createUser(db!, id);
  const rows = await db!`select id, profile_sticker from users where id in ${db!(members)}`;
  expect(rows).toHaveLength(12);
  for (const colour of Object.keys(legacyStickerColours)) {
    expect(rows.filter(row => row.profile_sticker.colour === colour)).toHaveLength(2);
  }
  expect(rows.every(row => row.profile_sticker.pattern === "plain")).toBe(true);
  await db!`update users set name = 'Different name' where id = ${members[0]}`;
  expect(await db!`select id, profile_sticker from users where id = ${members[0]}`)
    .toEqual(rows.filter(row => row.id === members[0]));
});


const memberId = "itest_lion_portrait_save";
vi.mock("@/lib/session", () => ({
  requireUser: async () => {
    const [profile] = await db!`select id, name, bio, profile_answers as "profileAnswers" from users where id = ${memberId}`;
    return profile;
  },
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

it.skipIf(!hasTestDatabase)("saves and reloads the eight selectable frame colours", async () => {
  const { PUT } = await import("@/app/api/profile/route");
  await cleanup(db!);
  await createUser(db!, memberId);
  for (const colour of Object.keys(stickerFramePalette)) {
    const response = await PUT(new Request("http://localhost/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileSticker: { colour } }),
    }));
    expect(response.status).toBe(200);
    const [reloaded] = await db!`select profile_sticker from users where id = ${memberId}`;
    expect(reloaded.profile_sticker).toEqual({ colour, pattern: "plain" });
  }
});

it.skipIf(!hasTestDatabase)("validates edited display names and leaves a legacy name intact when saving other fields", async () => {
  const { PUT } = await import("@/app/api/profile/route");
  const legacy = "Alexandria Magdalena Rivera Fernández";
  await db!`insert into users (id, name, email) values (${memberId}, ${legacy}, 'itest_lion_portrait_save@test.invalid')
    on conflict (id) do update set name = excluded.name`;
  const save = (details: object) => PUT(new Request("http://localhost/api/profile", {
    method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(details),
  }));
  expect((await save({ bio: "I like reading." })).status).toBe(200);
  expect((await save({ name: "Ána María " + "界".repeat(7) })).status).toBe(400);
  const [unchanged] = await db!`select name, bio from users where id = ${memberId}`;
  expect(unchanged).toEqual({ name: legacy, bio: "I like reading." });
  const compound = "Ána María " + "界".repeat(6);
  expect((await save({ name: compound })).status).toBe(200);
  const [saved] = await db!`select name from users where id = ${memberId}`;
  expect(saved.name).toBe(compound);
});

it.skipIf(!hasTestDatabase)("validates edited introductions and answers while preserving legacy fields", async () => {
  const { PUT } = await import("@/app/api/profile/route");
  const save = (details: object) => PUT(new Request("http://localhost/api/profile", {
    method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(details),
  }));
  const bio = "A\u0301".repeat(601);
  const legacyAnswer = "界".repeat(201);
  const answers = db!.json({ perfectSunday: legacyAnswer });
  await db!`insert into users (id, name, email, bio, profile_answers)
    values (${memberId}, 'Profile test', 'itest_lion_portrait_save@test.invalid', ${bio}, ${answers})
    on conflict (id) do update set bio = excluded.bio, profile_answers = excluded.profile_answers`;
  expect((await save({ bio, profileAnswers: { perfectSunday: legacyAnswer, homeName: "Casa" } })).status).toBe(200);
  expect((await save({ bio: bio + "x" })).status).toBe(400);
  expect((await save({ profileAnswers: { perfectSunday: legacyAnswer + "x" } })).status).toBe(400);
  const [unchanged] = await db!`select bio, profile_answers from users where id = ${memberId}`;
  expect(unchanged).toEqual({ bio, profile_answers: { perfectSunday: legacyAnswer, homeName: "Casa" } });

  const replacement = "A\u0301".repeat(600);
  const answer = "界".repeat(200);
  expect((await save({ bio: replacement, profileAnswers: { perfectSunday: answer } })).status).toBe(200);
  const [saved] = await db!`select bio, profile_answers from users where id = ${memberId}`;
  expect(saved).toEqual({ bio: replacement, profile_answers: { perfectSunday: answer, homeName: "Casa" } });
});
