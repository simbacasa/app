import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { getSql } from "@/db";
import { createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { activeSharedPostOwner, loadSharedPost, setPublicSharing, shareablePosts, sharedCoverKey } from "../shared-posts";
import { acceptedInvitationCode, answerSharedInvitation, askWithTelegram, beginSharedInvitation, ownedInvitationRequest, ownInvitationRequest, pruneSharedInvitationRequests, sharedInvitationInbox, verifySharedInvitation } from "../shared-invitation-requests";
import { sendAccountEmail } from "../billing-email";
import { findInviter } from "../invites";
import { runDataRetention } from "../data-retention";
import { fakeTelegram } from "@/test/telegram-mock";
import type { User } from "@/db/schema";

vi.mock("../billing-email", () => ({ accountEmailDeliveryAvailable: () => true, sendAccountEmail: vi.fn(async () => true) }));

const host = "itest_shared_post_host";
const other = "itest_shared_post_other";
const guest = "itest_shared_post_guest";
const db = hasTestDatabase ? testSql() : null!;
let offer: number;
let search: number;

beforeAll(async () => {
  if (!hasTestDatabase) return;
  // Runs within the same hour share their allowance.
  await db`delete from support_rate_limits`;
  await createUser(db, host);
  await createUser(db, other);
  offer = await createListing(db, host, "published", "Light-filled Templin room");
  search = await createRequest(db, host, "open");
  await db`update listings set neighbourhood='Lake district', private_address='Offer secret address',
    description='Offer secret description', recurring_mandatory_cost=${db.json({ cents: 1000, period: "night" })}, max_guests=2
    where id=${offer}`;
  await db`update housing_requests set note='Search secret description', areas=ARRAY['Secret search area'], max_budget_cents=5500, budget_period='night' where id=${search}`;
  await db`insert into listing_photos (listing_id, r2_key, sort_order, created_at) values
    (${offer}, 'uploads/itest_shared_post_host/1.jpg', 1, 0), (${offer}, 'uploads/itest_shared_post_host/2.jpg', 0, 0)`;
});

afterAll(async () => {
  if (!hasTestDatabase) return;
  await db`delete from users where id in (${host}, ${other}, ${guest})`;
  await db.end();
  await getSql().end({ timeout: 2 });
});

it.skipIf(!hasTestDatabase)("shares only public offer and search data and stops serving the cover when a post becomes inactive", async () => {
  expect(await loadSharedPost("offer", offer)).toBeNull();
  expect(await loadSharedPost("search", search)).toBeNull();
  expect(await sharedCoverKey(offer)).toBeNull();
  expect(await activeSharedPostOwner("offer", offer)).toBeNull();
  expect(await shareablePosts([offer], [search])).toEqual({ offer: new Map([[offer, false]]), search: new Map([[search, false]]) });
  expect(await setPublicSharing("offer", offer, other, true)).toBe(false);
  expect(await setPublicSharing("search", search, other, true)).toBe(false);
  expect(await loadSharedPost("offer", offer)).toBeNull();
  expect(await loadSharedPost("search", search)).toBeNull();
  expect(await setPublicSharing("offer", offer, host, true)).toBe(true);
  expect(await setPublicSharing("search", search, host, true)).toBe(true);
  expect(await shareablePosts([offer], [search])).toEqual({ offer: new Map([[offer, true]]), search: new Map([[search, true]]) });
  expect(await loadSharedPost("offer", offer)).toMatchObject({
    title: "Light-filled Templin room", place: "Berlin · Lake district", price: null,
    people: "Up to 2 people", cover: `/api/shared-cover/${offer}`,
  });
  const result = await loadSharedPost("search", search);
  expect(result).toMatchObject({ title: "Looking for a home in Berlin", place: "Berlin", price: null, cover: null });
  const output = JSON.stringify([await loadSharedPost("offer", offer), result]);
  expect(output).not.toMatch(/secret|itest_shared|uploads|telegram|deposit/i);
  expect(await sharedCoverKey(offer)).toContain("/2.jpg");
  await db`update listings set allow_public_sharing=false where id=${offer}`;
  expect(await sharedCoverKey(offer)).toBeNull();
  expect(await loadSharedPost("offer", offer)).toBeNull();
  await db`update listings set allow_public_sharing=true where id=${offer}`;
  await db`update listings set status='paused' where id=${offer}`;
  expect((await shareablePosts([offer], [])).offer.size).toBe(0);
  expect(await loadSharedPost("offer", offer)).toBeNull();
  expect(await sharedCoverKey(offer)).toBeNull();
  await db`update listings set status='published' where id=${offer}`;
  await db`update housing_requests set status='found' where id=${search}`;
  expect(await loadSharedPost("search", search)).toBeNull();
  await db`update housing_requests set status='open' where id=${search}`;
});

it.skipIf(!hasTestDatabase)("verifies before inbox delivery and prevents duplicate, unauthorised and inactive responses", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-shared-post-test");
  const mail = vi.mocked(sendAccountEmail);
  mail.mockClear();
  const origin = "http://localhost:4001";
  const request = new Request(`${origin}/api/shared-invitations`);
  const details = { kind: "offer" as const, postId: offer, firstName: "João", email: "shared-offer@example.test", note: "I would love to apply." };
  try {
    expect(await beginSharedInvitation(request, origin, details)).toBe("check-email");
    expect(await beginSharedInvitation(request, origin, { ...details, email: details.email.toUpperCase() })).toBe("check-email");
    expect(mail).toHaveBeenCalledTimes(1);
    expect(await sharedInvitationInbox(host)).toEqual([]);
    const verification = new URL(mail.mock.calls[0][3].match(/http[^\s]+/)![0]).searchParams.get("token")!;
    expect(await verifySharedInvitation("unverified")).toBeNull();
    expect(await verifySharedInvitation(verification)).toBeTruthy();
    expect(await verifySharedInvitation(verification)).toBeNull();
    const [item] = await sharedInvitationInbox(host);
    expect(item).toMatchObject({ firstName: details.firstName, email: details.email, note: details.note, href: `/listing/${offer}` });
    expect(await sharedInvitationInbox(other)).toEqual([]);
    expect(await answerSharedInvitation(other, item.id, "send")).toBe(false);
    await db`update users set invitations_disabled=true where id=${host}`;
    expect(await answerSharedInvitation(host, item.id, "send")).toBe(false);
    await db`update users set invitations_disabled=false where id=${host}`;
    expect(await answerSharedInvitation(host, item.id, "send")).toBe(true);
    expect(await answerSharedInvitation(host, item.id, "send")).toBe(false);
    const code = new URL(mail.mock.calls[1][3].match(/http[^\s]+/)![0]).pathname.split("/").pop()!;
    expect(await findInviter(code)).toMatchObject({ id: host });
    expect(await sharedInvitationInbox(host)).toEqual([]);

    const seeker = { ...details, kind: "search" as const, postId: search, email: "shared-search@example.test" };
    expect(await beginSharedInvitation(request, origin, seeker)).toBe("check-email");
    const searchToken = new URL(mail.mock.calls[2][3].match(/http[^\s]+/)![0]).searchParams.get("token")!;
    await db`update housing_requests set status='paused' where id=${search}`;
    expect(await verifySharedInvitation(searchToken)).toBeNull();
    expect(await beginSharedInvitation(request, origin, { ...seeker, email: "inactive@example.test" })).toBe("unavailable");
    await db`update housing_requests set status='open' where id=${search}`;
    expect(await verifySharedInvitation(searchToken)).toBeTruthy();
    const [decline] = await sharedInvitationInbox(host);
    expect(await answerSharedInvitation(host, decline.id, "decline")).toBe(true);
    expect(await answerSharedInvitation(host, decline.id, "send")).toBe(false);
    for (let attempt = 0; attempt < 3; attempt++) await beginSharedInvitation(request, origin, details);
    expect(await beginSharedInvitation(request, origin, details)).toBe("limited");
    expect(mail).toHaveBeenCalledTimes(3);
    const unsent = { ...details, email: "unsent@example.test" };
    vi.mocked(sendAccountEmail).mockResolvedValueOnce(false);
    expect(await beginSharedInvitation(request, origin, unsent)).toBe("unavailable");
    expect(await db`select id from shared_post_invitation_requests where email='unsent@example.test'`).toHaveLength(0);
    expect(await beginSharedInvitation(request, origin, unsent)).toBe("check-email");
  } finally { vi.unstubAllEnvs(); }
});

it.skipIf(!hasTestDatabase)("lets someone ask with Telegram, tells only them about a yes and removes the account when nothing comes of it", async () => {
  vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-shared-post-test");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
  const bot = fakeTelegram();
  const request = new Request("http://localhost:4001/api/shared-invitations");
  const ask = async (kind: "offer" | "search" = "offer") => {
    const [row] = await db`select id, name, telegram_id::int as "telegramId", member_status as "memberStatus", invited_by_id as "invitedById" from users where id=${guest}`;
    return askWithTelegram(request, row as unknown as User, { kind, postId: kind === "offer" ? offer : search, note: "Hello there" });
  };
  const people = async () => (await db`select id from users where id=${guest}`).length;
  const signUp = async () => {
    await createUser(db, guest, { telegramId: 990177, handle: "@anna_asks", idCheckStatus: "none" });
    await db`update users set name='Anna Example', member_status='pending', onboarding_profile_at=null, house_rules_accepted_at=null where id=${guest}`;
  };
  try {
    await signUp();
    const first = await ask();
    expect(first).toMatchObject({ status: "sent", id: expect.any(String) });
    expect(await ask()).toEqual({ status: "sent", id: null });
    const { id } = first as { id: string };
    expect(await ownedInvitationRequest(host, id)).toMatchObject({ firstName: "Anna", handle: "@anna_asks", email: null, note: "Hello there", status: "pending" });
    expect(await ownedInvitationRequest(other, id)).toBeNull();
    expect(await ownInvitationRequest(guest, "offer", offer)).toBe("waiting");
    expect(await acceptedInvitationCode(guest)).toBeNull();
    expect(await answerSharedInvitation(other, id, "send")).toBe(false);
    expect(await answerSharedInvitation(host, id, "send")).toBe(true);
    expect(await answerSharedInvitation(host, id, "send")).toBe(false);
    expect(await ownInvitationRequest(guest, "offer", offer)).toBe("invited");
    const code = (await acceptedInvitationCode(guest))!;
    expect(await findInviter(code)).toMatchObject({ id: host });
    expect(bot.sends()).toHaveLength(1);
    expect(bot.sends()[0].params).toMatchObject({ chat_id: 990177 });
    expect(JSON.stringify(bot.sends()[0].params.reply_markup)).toContain(`/join/${code}`);

    // A no stays quiet.
    const second = await ask("search") as { id: string };
    expect(await answerSharedInvitation(host, second.id, "decline")).toBe(true);
    expect(await ownInvitationRequest(guest, "search", search)).toBe("waiting");
    expect(bot.sends()).toHaveLength(1);

    await runDataRetention();
    expect(await people()).toBe(1);
    await db`update shared_post_invitation_requests set expires_at=now() - interval '4 days' where requester_id=${guest}`;
    await pruneSharedInvitationRequests();
    await db`update users set invited_by_id=${host} where id=${guest}`;
    await runDataRetention();
    expect(await people()).toBe(1);
    expect(await ask()).toEqual({ status: "not-needed" });
    await db`update users set invited_by_id=null where id=${guest}`;
    await runDataRetention();
    expect(await people()).toBe(0);
    expect(await db`select 1 from shared_post_invitation_requests where id=${id}`).toHaveLength(0);
  } finally { vi.unstubAllEnvs(); vi.unstubAllGlobals(); }
});
