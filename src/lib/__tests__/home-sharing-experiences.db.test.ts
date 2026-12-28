import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { saveFeedback } from "../stay-feedback";
import { todayInBerlin } from "../dates";
import { cancelExperiencePeriod, completedExperienceCount, experienceForParticipant, experienceNotices, listMemberArrangements, publishedExperiences, publishedPair, submitExperience } from "../home-sharing-experiences";

describe.skipIf(!hasTestDatabase)("mutual reviews", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const today = todayInBerlin();
  const host = "itest_experience_host";
  const guest = "itest_experience_guest";
  const outsider = "itest_experience_outsider";
  const payload = { answers: ["yes", "partly", "no", "yes"] as const, recommendation: "no" as const, body: "A fair but critical experience." };
  const draft = { ...payload, answers: [...payload.answers] };

  async function period(arrangement: string, start: number, end: number) {
    const [row] = await db`INSERT INTO stays (arrangement_id,listing_title,host_id,guest_id,starts_on,ends_on)
      VALUES (${arrangement},'Synthetic flat',${host},${guest},${start},${end}) RETURNING id`;
    return Number(row.id);
  }

  beforeAll(async () => {
    await cleanup(db);
    await createUser(db, host, { telegramId: 883201 });
    await createUser(db, guest, { telegramId: 883202 });
    await createUser(db, outsider, { telegramId: 883203 });
  });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("counts one arrangement, hides private data and publishes negative feedback when both submit", async () => {
    const id = randomUUID();
    await period(id, today - 10, today - 4);
    await period(id, today - 3, today);
    expect(await completedExperienceCount(host)).toBe(1);
    expect(await experienceForParticipant(id, outsider)).toBeNull();
    await db`UPDATE users SET name='Mira Example', profile_sticker='{"colour":"lavender","pattern":"plain"}' WHERE id=${host}`;
    expect((await experienceForParticipant(id, guest))?.other).toMatchObject({
      name: "Mira", profileSticker: { colour: "lavender", pattern: "plain" },
    });
    expect(await submitExperience(id, host, draft)).toBe("waiting");
    expect(await publishedExperiences(guest)).toEqual([]);
    expect((await experienceForParticipant(id, guest))?.own).toBeUndefined();
    expect(await submitExperience(id, host, { ...draft, body: "Edited" })).toBe("waiting");
    expect(await publishedPair(id, guest, host)).toEqual({ own: null, theirs: null });
    expect(await submitExperience(id, guest, draft)).toBe("published");
    expect(await publishedPair(id, guest, host)).toEqual({
      own: { id: expect.any(Number), body: draft.body, recommendation: "no", reply: null },
      theirs: { id: expect.any(Number), body: "Edited", recommendation: "no", reply: null },
    });
    expect(await publishedPair(randomUUID(), guest, host)).toEqual({ own: null, theirs: null });
    expect(await submitExperience(id, guest, draft)).toBe("closed");
    const [review] = await publishedExperiences(guest);
    expect(review).toMatchObject({ body: "Edited", recommendation: "no", author_name: "Mira", author_sticker: { colour: "lavender", pattern: "plain" } });
    expect(review).not.toHaveProperty("answers");
  });

  it("allows partial cancellation, excludes fully cancelled arrangements and avoids duplicate notices", async () => {
    const partial = randomUUID();
    await period(partial, today - 8, today - 2);
    const future = await period(partial, today + 2, today + 6);
    expect(await cancelExperiencePeriod(partial, future, outsider)).toBe("closed");
    expect(await cancelExperiencePeriod(partial, future, host)).toBe("cancelled");
    expect((await experienceForParticipant(partial, guest))?.window?.open).toBe(true);
    const full = randomUUID();
    expect(await cancelExperiencePeriod(full, await period(full, today + 3, today + 8), guest)).toBe("cancelled");
    expect(await submitExperience(full, guest, draft)).toBe("closed");
    const notices = await experienceNotices(today, 100);
    expect(notices.filter(row => row.id === partial)).toHaveLength(2);
    expect(notices.filter(row => row.id === full)).toHaveLength(0);
    await db`INSERT INTO bot_notices (user_id,notice_key,outcome) VALUES (${host},${`experience:${partial}:invite`},'sent')`;
    expect((await experienceNotices(today, 100)).filter(row => row.id === partial)).toHaveLength(1);
    expect((await experienceNotices(today + 9, 100)).filter(row => row.id === partial).map(row => row.kind)).toEqual(["reminder", "reminder"]);
  });

  it("lists only participant arrangements and limits sensitive card details to eligible viewers", async () => {
    const arrangement = randomUUID();
    await db`UPDATE users SET name='Mira Example', profile_sticker='{"colour":"lavender","pattern":"plain"}' WHERE id=${host}`;
    const recorded = await period(arrangement, today - 4, today - 1);
    const cancelled = await period(arrangement, today + 5, today + 8);
    await cancelExperiencePeriod(arrangement, cancelled, host);

    const cards = await listMemberArrangements(guest, true);
    expect(cards.find(card => card.id === arrangement)).toMatchObject({
      title: "Synthetic flat", periods: 2, cancelled: 1, end_day: today - 1,
      dates: [{ id: recorded, starts_on: today - 4, ends_on: today - 1 }],
      review_due: true, as_host: false, other_name: "Mira", other_sticker: { colour: "lavender", pattern: "plain" },
    });
    expect((await listMemberArrangements(guest, false)).find(card => card.id === arrangement))
      .toMatchObject({ photo_key: null, other_name: null, other_image: null, other_sticker: null });
    expect(await listMemberArrangements(outsider, true)).toEqual([]);

    const due = async () => (await listMemberArrangements(guest, true)).find(card => card.id === arrangement)?.review_due;
    expect(await submitExperience(arrangement, guest, draft)).toBe("waiting");
    expect(await due()).toBe(false);
    await db`DELETE FROM reviews WHERE arrangement_id=${arrangement}`;
    expect(await due()).toBe(true);
    await db`UPDATE stays SET ends_on=${today - 14} WHERE id=${recorded}`;
    expect(await due()).toBe(false);
  });

  it("publishes a single submission at expiry without accepting late edits", async () => {
    const id = randomUUID();
    await period(id, today - 20, today);
    expect(await submitExperience(id, host, { ...draft, body: "Single review" })).toBe("waiting");
    await db`UPDATE stays SET ends_on=${today - 14} WHERE arrangement_id=${id}`;
    expect((await publishedExperiences(guest)).some(review => review.body === "Single review")).toBe(true);
    expect(await submitExperience(id, host, draft)).toBe("closed");
  });
  it("allows a confidential concern outside the review window without publishing it", async () => {
    const arrangement = randomUUID();
    const id = await period(arrangement, today - 60, today - 50);
    expect(await saveFeedback(id, guest, "not_right", "Private concern")).toEqual({ ok: false, reason: "closed" });
    expect(await saveFeedback(id, guest, "not_right", "Private concern", new Date(), true)).toMatchObject({ ok: true, flagOpened: true });
    expect((await publishedExperiences(host)).some(review => review.body === "Private concern")).toBe(false);
  });

});
