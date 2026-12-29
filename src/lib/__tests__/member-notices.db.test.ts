import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { getDb } from "@/db";
import { todayInBerlin } from "@/lib/dates";

const start = "2026-11-30";
const cutoff = "2027-01-11";
const member = "itest_telegram_member";
const now = new Date();
const shift = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);
const dayBefore = new Date("2027-01-04T06:00:00Z");
const transition = new Date("2027-01-11T06:00:00Z");

describe.skipIf(!hasTestDatabase)("member notices", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let bot: ReturnType<typeof fakeTelegram>;
  const bodies = () => bot.sends().map(call => String(call.params.text));

  beforeAll(() => cleanup(db));
  beforeEach(async () => {
    await cleanup(db);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
    bot = fakeTelegram();
    await createUser(db, member, { telegramId: 990001 });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  function configureLaunch() {
    vi.stubEnv("CHARGING_STARTS", cutoff);
  }
  function enableTestBillingMail() {
    vi.stubEnv("MEMBERSHIP_PAYMENTS", "sandbox");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_mock");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_mock");
    vi.stubEnv("STRIPE_MEMBERSHIP_PRODUCT", "prod_mock");
    vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "test-provider");
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "777777777:fixture-only");
    vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", "hello@simbacasa.com");
  }
  async function activateFounder() {
    await db`update users set community_activated_at='2026-12-03', community_activation_required=true where id=${member}`;
  }
  async function paidOffer(protectedLaunch: boolean) {
    const id = await createListing(db, member, "published");
    await db`update listings set launch_entitled=${protectedLaunch} where id=${id}`;
    await db`update availability_blocks set start_day=${todayInBerlin(now) + 10}, end_day=${todayInBerlin(now) + 90} where listing_id=${id}`;
    await db`insert into listing_publication_entitlements (user_id, kind, post_id, source)
      values (${member}, 'offer', ${id}, ${protectedLaunch ? "launch" : "paid"})`;
    return id;
  }
  async function addPeriod(ends: Date, starts = shift(ends, -30)) {
    await db`insert into publishing_memberships (user_id, starts_at, ends_at, source)
      values (${member}, ${starts}, ${ends}, 'payment')`;
  }

  it("skips paying members and emails members Telegram can't reach", async () => {
    configureLaunch();
    enableTestBillingMail();
    await activateFounder();
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const mail = () => db`select key, period_at, payload from membership_billing_mail where user_id=${member}`;
    await addPeriod(shift(dayBefore, 300), shift(dayBefore, -60));
    await sendMemberNotices(dayBefore);
    expect(bodies()).toHaveLength(0);
    expect(await mail()).toHaveLength(0);
    await db`delete from publishing_memberships where user_id=${member}`;
    await db`update users set bot_dm_status='blocked', account_email='hello@simbacasa.com', account_email_verified_at=now() where id=${member}`;
    await sendMemberNotices(dayBefore);
    await sendMemberNotices(dayBefore);
    expect(bodies()).toHaveLength(0);
    const queued = await mail();
    expect(queued).toHaveLength(1);
    expect(queued[0].payload).toMatchObject({ recipient: "hello@simbacasa.com", text: expect.stringContaining("11 January 2027") });
    await db`update users set bot_dm_status='ok' where id=${member}`;
    await sendMemberNotices(dayBefore);
    expect(bodies()).toHaveLength(0);
  });

  it("announces the publishing transition once to members without sending applicants a joining deadline", async () => {
    configureLaunch();
    await activateFounder();
    for (const [id, chat] of [["itest_invited", 990002], ["itest_waived", 990003], ["itest_uninvited", 990004]] as const) {
      await createUser(db, id, { telegramId: chat });
      await db`update users set member_status='pending', community_entry_source=${id === "itest_uninvited" ? null : "invitation"}
        where users.id=${id}`;
    }
    await db`update users set join_requested_at='2026-12-15', community_launch_waived_at='2026-12-15' where id='itest_waived'`;
    const { sendMemberNotices } = await import("@/lib/member-notices");
    await sendMemberNotices(shift(dayBefore, -1));
    expect(bodies()).toHaveLength(0);
    await sendMemberNotices(dayBefore);
    await sendMemberNotices(dayBefore);
    expect(bodies()).toEqual([expect.stringContaining("A new chapter")]);
    await sendMemberNotices(transition);
    await sendMemberNotices(transition);
    expect(bodies()).toHaveLength(2);
    expect(bodies().at(-1)).toContain("Here's to the next chapter");
  });

  it("keeps an ambiguous send claimed, and marks a blocked bot", async () => {
    configureLaunch();
    await activateFounder();
    const { sendMemberNotices } = await import("@/lib/member-notices");
    bot.script(() => "timeout");
    await sendMemberNotices(dayBefore);
    await sendMemberNotices(dayBefore);
    expect(bodies()).toHaveLength(1);
    expect(await db`select outcome from bot_notices where user_id=${member}`).toEqual([{ outcome: "sending" }]);
    bot.script(() => ({ ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 }));
    await sendMemberNotices(transition);
    expect(await db`select bot_dm_status from users where id=${member}`).toEqual([{ bot_dm_status: "blocked" }]);
  });

  it("sends the advance warning and actual pause once, while protected listings stay live", async () => {
    const end = shift(now, 1);
    await addPeriod(end);
    const paid = await paidOffer(false);
    const protectedOffer = await paidOffer(true);
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const { reconcileListingVisibility } = await import("@/lib/membership-visibility");
    await sendMemberNotices(now);
    await sendMemberNotices(shift(end, 1));
    await sendMemberNotices(shift(end, 3));
    expect(bodies()).toHaveLength(1);
    expect(bodies()[0]).toContain("A little heads-up.");
    await sendMemberNotices(shift(end, 4));
    await sendMemberNotices(shift(end, 4));
    expect(bodies()).toHaveLength(1);
    const hiddenAt = shift(end, 7);
    const justBefore = new Date(hiddenAt.getTime() - 1);
    expect(await reconcileListingVisibility(justBefore)).toEqual([]);
    expect(await reconcileListingVisibility(hiddenAt)).toEqual([{ kind: "offer", id: paid }]);
    await sendMemberNotices(hiddenAt);
    await sendMemberNotices(hiddenAt);
    expect(bodies()).toHaveLength(2);
    expect(bodies()[1]).toContain("We've hidden one");
    expect(await db`select id, status from listings where id in (${paid}, ${protectedOffer}) order by id`).toEqual([
      { id: paid, status: "paused" }, { id: protectedOffer, status: "published" },
    ]);
  });

  it("skips expiry reminders for protected posts and renewed memberships", async () => {
    const end = shift(now, 1);
    await addPeriod(end);
    await paidOffer(true);
    const { sendMemberNotices } = await import("@/lib/member-notices");
    await sendMemberNotices(now);
    await paidOffer(false);
    await addPeriod(shift(end, 30), end);
    await sendMemberNotices(now);
    await sendMemberNotices(shift(end, 2));
    expect(bodies()).toHaveLength(0);
  });

  it("keeps routine Telegram membership notices in English regardless of older language preferences", async () => {
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    await db`update users set telegram_language='de' where id=${member}`;
    await enqueueMembershipNotice(getDb(), member, "test-activated", { notice: "paid" });
    await dispatchMembershipNotices(member);
    await db`update users set website_language='en' where id=${member}`;
    await enqueueMembershipNotice(getDb(), member, "test-cancel", { notice: "cancelled", end: shift(now, 5).toISOString() });
    await dispatchMembershipNotices(member);
    await db`update users set website_language='de' where id=${member}`;
    await enqueueMembershipNotice(getDb(), member, "test-failed", { notice: "failed" });
    await dispatchMembershipNotices(member);
    expect(bodies()).toEqual([expect.stringContaining("Thanks for your roar"), expect.stringContaining("See you around"),
      expect.stringContaining("A little hiccup")]);
  });

  it.each([true, false])("combines only if publication is already confirmed at the dispatch decision (%s)", async alreadyPublished => {
    const { enqueueMembershipNotice, dispatchMembershipNotices, notifyNewPublication } = await import("@/lib/telegram-membership");
    vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", "test-roar");
    const journey = { attempt: "2eb1e041-031e-465f-9717-c7c88ceb2002", kind: "offer" as const };
    const id = await createListing(db, member, "published", "A test room");
    const publish = () => db`insert into publication_attempts (user_id, attempt_id, kind, post_id)
      values (${member}, ${journey.attempt}, 'offer', ${id})`;
    await enqueueMembershipNotice(getDb(), member, "test-paid", { notice: "paid", journey });
    if (alreadyPublished) await publish();
    await Promise.all([dispatchMembershipNotices(member), dispatchMembershipNotices(member)]);
    expect(bodies()).toHaveLength(1);
    expect(bot.calls.filter(call => call.method === "sendSticker")).toHaveLength(1);
    if (!alreadyPublished) {
      expect(bodies()[0]).toContain("You're ready to share");
      await publish();
    }
    await Promise.all([notifyNewPublication(member, "offer", id, "A test room", journey.attempt),
      notifyNewPublication(member, "offer", id, "A test room", journey.attempt)]);
    expect(bodies()).toHaveLength(alreadyPublished ? 1 : 2);
    expect(bot.calls.filter(call => call.method === "sendSticker")).toHaveLength(1);
    expect(bodies().at(-1)).toContain(alreadyPublished ? "Your membership is active and your home" : "Your home is on the NoticeGlobe");
  });
  it.each(["paid", "reactivated"] as const)("sends Happy Roar only for a first paid activation (%s)", async notice => {
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", "test-roar");
    const id = await createListing(db, member, "published", "A test room");
    const journey = { attempt: "2eb1e041-031e-465f-9717-c7c88ceb2002", kind: "offer" as const };
    await db`insert into publication_attempts (user_id, attempt_id, kind, post_id)
      values (${member}, ${journey.attempt}, 'offer', ${id})`;
    await enqueueMembershipNotice(getDb(), member, "test-combined-sticker", { notice, journey });
    await Promise.all([dispatchMembershipNotices(member), dispatchMembershipNotices(member)]);
    expect(bodies()).toEqual([expect.stringContaining("Your membership is active and your home")]);
    expect(bot.calls.map(call => call.method)).toEqual(notice === "paid" ? ["sendMessage", "sendSticker"] : ["sendMessage"]);
    if (notice === "paid") expect(bot.calls[1].params).toEqual({ chat_id: 990001, sticker: "test-roar" });
  });

  it.each([true, false])("sends the welcome sticker only after verified activation (waived: %s)", async waived => {
    const { onMemberApproved, onCommunityActivated } = await import("@/lib/bot");
    vi.stubEnv("TELEGRAM_WELCOME_STICKER_ID", "test-welcome");
    await db`update users set community_activation_required=true, community_entry_source='telegram',
      community_approved_at=now(), join_requested_at=now(), account_email_verified_at=now(),
      community_launch_waived_at=case when ${waived} then now() else null end
      where id=${member}`;
    await onMemberApproved(member);
    expect(bot.calls.filter(call => call.method === "sendSticker")).toEqual([]);
    expect(bodies()).toEqual([expect.stringContaining("Good news! 🦁")]);
    await db`update users set community_activated_at=now() where id=${member}`;
    bot.script(call => call.method === "sendSticker" ? "timeout" : undefined);
    await onCommunityActivated(member);
    await onCommunityActivated(member);
    expect(bot.calls.filter(call => call.method === "sendSticker")).toEqual([
      { method: "sendSticker", params: { chat_id: 990001, sticker: "test-welcome" } },
    ]);
    const milestone = bot.calls.findIndex(call => call.method === "sendSticker");
    expect(bot.calls[milestone - 1]).toMatchObject({ method: "sendMessage", params: { text: expect.stringContaining("Welcome to SimbaCasa!") } });
  });

  it("sends one ready-to-join email and Telegram message in both approval orders across deletion and reapplication", async () => {
    const { requestAccountEmail, verifyAccountEmail } = await import("../account-email");
    const { deleteAccount } = await import("../account-deletion");
    const { activateWaivedCommunityAccount } = await import("../community-joining");
    const { onApplicationSubmitted, onCommunityActivated, onIdChecked, onMemberApproved } = await import("../bot");
    const { reviewIdCheck } = await import("../id-check");
    configureLaunch();
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "777777777:fixture-only");
    vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.test");
    vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "synthetic");
    vi.stubEnv("TELEGRAM_WELCOME_STICKER_ID", "test-welcome");
    const providerFetch = globalThis.fetch;
    const mails: { subject: string; htmlbody: string; to: { email_address: { address: string } }[] }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input) !== "https://cpaas.zoho.eu/v1.1/email") return providerFetch(input, init);
      mails.push(JSON.parse(String(init?.body)));
      return Response.json({ request_id: `test-ready-${mails.length}` });
    });

    const email = "hello@simbacasa.com";
    vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", email);
    const applicant = "itest_telegram_reapplicant";
    const operator = "itest_telegram_operator";
    await createUser(db, operator, { isAdmin: true });
    const submission = new Date("2026-12-05T10:00:00Z");
    for (const [index, id] of [member, applicant].entries()) {
      if (index) await createUser(db, id, { telegramId: 990001 });
      await db`insert into accounts (id, user_id, account_id, provider_id) values (${id}, ${id}, '990001', 'telegram')`;
      const [initial] = await db`select account_email, account_email_verified_at, community_approved_at, community_activated_at,
        community_launch_waived_at from users where id=${id}`;
      expect(Object.values(initial)).toEqual([null, null, null, null, null]);
      await db`update users set member_status='pending', id_check_status='submitted', id_submitted_at=${new Date()}, account_email_required=true,
        community_activation_required=true, community_entry_source='telegram', join_requested_at=${submission} where id=${id}`;
      await onApplicationSubmitted(id);
      const challenge = await requestAccountEmail(id, email);
      expect(challenge.status).toBe("send");
      if (challenge.status !== "send") throw new Error("Missing synthetic email challenge");
      const { token } = challenge;
      async function confirmEmail() {
        expect(await verifyAccountEmail(token)).toBe(true);
        expect(await requestAccountEmail(id, email)).toEqual({ status: "verified" });
        await onMemberApproved(id);
      }
      async function approve() {
        expect(await reviewIdCheck(id, "verified", operator, "pending")).toBe(true);
        await onIdChecked(id, "verified");
      }
      await (index === 0 ? confirmEmail() : approve());
      expect(mails).toHaveLength(index);
      expect(bodies().filter(body => body.includes("Good news! 🦁"))).toHaveLength(index);
      // Approved before the address is confirmed: they hear about it and what is left to do.
      expect(bodies().filter(body => body.includes("You're nearly in! 🦁"))).toHaveLength(index);
      await (index === 0 ? approve() : confirmEmail());
      await Promise.all([onMemberApproved(id), onMemberApproved(id)]);
      expect(mails).toHaveLength(index + 1);
      expect(mails[index]).toMatchObject({
        subject: "Your application was approved!",
        htmlbody: expect.stringContaining("/join/activate"),
        to: [{ email_address: { address: email } }],
      });
      expect(bodies().filter(body => body.includes("Good news! 🦁"))).toHaveLength(index + 1);
      expect(bot.calls.filter(call => call.method === "sendSticker")).toHaveLength(index);
      expect(await activateWaivedCommunityAccount(id)).toBe(true);
      await onCommunityActivated(id);
      await onCommunityActivated(id);
      expect(bot.calls.filter(call => call.method === "sendSticker")).toHaveLength(index + 1);
      expect(bodies().filter(body => body.includes("officially part of our community"))).toHaveLength(index + 1);
      if (index === 0) {
        expect(await deleteAccount(id)).toMatchObject({ deleted: true });
        expect(await db`select id from users where id=${id}`).toEqual([]);
        expect(await db`select id from accounts where provider_id='telegram' and account_id='990001'`).toEqual([]);
        expect(await db`select user_id from account_email_challenges where user_id=${id}`).toEqual([]);
        expect(await db`select user_id from bot_notices where user_id=${id}`).toEqual([]);
      }
    }
  });

  it.each(["disabled", "rejected", "timeout"] as const)("keeps the paid membership text settled when the optional sticker is %s", async outcome => {
    const { sendCommunityMessage } = await import("@/lib/telegram-direct");
    vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", outcome === "disabled" ? "" : "test-roar");
    bot.script(call => call.method !== "sendSticker" ? undefined : outcome === "timeout" ? "timeout"
      : { ok: false, description: "Bad Request: wrong file identifier", error_code: 400 });
    const key = "test-sticker-optional";
    await sendCommunityMessage(member, key, "paid");
    await sendCommunityMessage(member, key, "paid");
    expect(bot.calls.map(call => call.method)).toEqual(outcome === "disabled" ? ["sendMessage"] : ["sendMessage", "sendSticker"]);
    expect(await db`select outcome from bot_notices where user_id=${member} and notice_key=${key}`).toEqual([{ outcome: "sent" }]);
  });

  it("keeps configured stickers off sensitive notices and ordinary publications", async () => {
    const { sendCommunityMessage } = await import("@/lib/telegram-direct");
    vi.stubEnv("TELEGRAM_WELCOME_STICKER_ID", "test-welcome");
    vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", "test-roar");
    vi.stubEnv("TELEGRAM_CONNECTION_STICKER_ID", "test-connection");
    const kinds = ["rejected", "failed", "cancelled", "offer", "search"] as const;
    for (const kind of kinds) await sendCommunityMessage(member, `test-text-only-${kind}`, kind);
    expect(bot.calls.map(call => call.method)).toEqual(kinds.map(() => "sendMessage"));
  });

  it("reports restored listings once and leaves ordinary publication confirmations out of restoration", async () => {
    const id = await paidOffer(false);
    await db`update listings set status='paused', paused_reason='membership_expiry' where id=${id}`;
    await addPeriod(shift(now, 30), shift(now, -1));
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    await enqueueMembershipNotice(getDb(), member, "test-recovered", { notice: "reactivated" });
    await dispatchMembershipNotices(member);
    await dispatchMembershipNotices(member);
    expect(await db`select status from listings where id=${id}`).toEqual([{ status: "published" }]);
    expect(bodies()).toEqual([expect.stringContaining("one of your posts is back online")]);
  });

  it("restores eligible posts without Telegram and queues an email once", async () => {
    const offer = await paidOffer(false);
    const suspended = await paidOffer(false);
    await db`update listings set status='paused', paused_reason='membership_expiry' where id=${offer}`;
    await db`update listings set status='hidden', paused_reason='membership_expiry' where id=${suspended}`;
    await addPeriod(shift(now, 365), shift(now, -1));
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      values (${member},'active','hello@simbacasa.com','de','test',now(),2000,'year')`;
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    await enqueueMembershipNotice(getDb(), member, "without-bot", { notice: "reactivated" });
    await Promise.all([dispatchMembershipNotices(member), dispatchMembershipNotices(member)]);
    expect(await db`select status from listings where id in (${offer}, ${suspended}) order by id`).toEqual([
      { status: "published" }, { status: "hidden" },
    ]);
    expect(await db`select payload->>'text' as text from membership_billing_mail where user_id=${member}`).toEqual([
      { text: expect.stringContaining("One of your posts is back online") },
    ]);
    expect(bodies()).toHaveLength(0);
  });

  it("sends only the confirmation when someone buys again, unless posts came back online", async () => {
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    const queued = () => db`select payload->>'text' as text from membership_billing_mail where user_id=${member}`;
    await addPeriod(shift(now, 365), shift(now, -1));
    await enqueueMembershipNotice(getDb(), member, "bought-again", { notice: "reactivated", confirmed: true });
    await dispatchMembershipNotices(member);
    expect(await queued()).toHaveLength(0);
    expect(bodies()).toEqual([expect.stringContaining("Your membership is active again")]);

    await enqueueMembershipNotice(getDb(), member, "no-confirmation", { notice: "reactivated" });
    await dispatchMembershipNotices(member);
    expect(await queued()).toEqual([{ text: expect.stringContaining("Your membership is active again") }]);
    await db`delete from membership_billing_mail where user_id=${member}`;

    const offer = await paidOffer(false);
    await db`update listings set status='paused', paused_reason='membership_expiry' where id=${offer}`;
    await enqueueMembershipNotice(getDb(), member, "bought-again-with-post", { notice: "reactivated", confirmed: true });
    await dispatchMembershipNotices(member);
    expect(await queued()).toEqual([{ text: expect.stringMatching(/^One of your posts is back online/) }]);
  });

  it("queues a separate notice only after a later restoration succeeds", async () => {
    const offer = await paidOffer(false);
    const { reconcileListingVisibility } = await import("@/lib/membership-visibility");
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    await addPeriod(shift(now, 30), shift(now, -1));
    await enqueueMembershipNotice(getDb(), member, "pending-restore", { notice: "reactivated" });
    await dispatchMembershipNotices(member);
    expect(bodies()).toEqual([expect.stringContaining("Your membership is active again")]);
    await db`update listings set status='paused', paused_reason='membership_expiry' where id=${offer}`;
    await reconcileListingVisibility(now);
    await reconcileListingVisibility(now);
    await dispatchMembershipNotices(member);
    await dispatchMembershipNotices(member);
    expect(bodies()).toHaveLength(2);
    expect(bodies()[1]).toContain("one of your posts is back online");
    expect(await db`select payload->>'text' as text from membership_billing_mail where user_id=${member} and key like 'mail:telegram:restored:%'`).toEqual([
      { text: expect.stringContaining("One of your posts is back online.") },
    ]);
  });

  it("keeps a single private support request and grants no publishing entitlement", async () => {
    const { requestMembershipContact, completeMembershipContact } = await import("@/lib/membership-support");
    await Promise.all([requestMembershipContact(member), requestMembershipContact(member)]);
    expect(await db`select user_id, contacted_at from membership_support_contacts`).toEqual([
      { user_id: member, contacted_at: null },
    ]);
    expect(await completeMembershipContact(member)).toBe(true);
    expect(await completeMembershipContact(member)).toBe(false);
    await requestMembershipContact(member);
    expect(await db`select user_id, contacted_at from membership_support_contacts`).toEqual([
      { user_id: member, contacted_at: null },
    ]);
    expect(await db`select id from publishing_memberships where user_id=${member}`).toEqual([]);
  });

  it("queues the grace email once when no advance warning was sent", async () => {
    enableTestBillingMail();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      values (${member},'canceled','hello@simbacasa.com','de','test',now(),2000,'year')`;
    const end = shift(now, 1);
    await addPeriod(end);
    await paidOffer(false);
    const { sendMemberNotices } = await import("@/lib/member-notices");
    await sendMemberNotices(end);
    await sendMemberNotices(end);
    await sendMemberNotices(shift(end, 4));
    await sendMemberNotices(shift(end, 4));
    expect(await db`select payload->'design'->>'locale' as locale, payload->>'subject' as subject, payload->'design'->'delivery' as delivery from membership_billing_mail where user_id=${member} order by key`).toEqual([
      { locale: "en", subject: "Your posts are still online. ⏳", delivery: null },
    ]);
  });

  it("uses one expiry channel and falls back on a confirmed Telegram block", async () => {
    enableTestBillingMail();
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      values (${member},'canceled','hello@simbacasa.com','de','test',now(),2000,'year')`;
    const end = shift(now, 1);
    await addPeriod(end);
    const offer = await paidOffer(false);
    const { sendMemberNotices } = await import("@/lib/member-notices");
    await sendMemberNotices(now);
    expect(bodies()).toHaveLength(1);
    expect(await db`select key from membership_billing_mail where user_id=${member}`).toEqual([]);
    const pauseAt = shift(end, 7);
    await db`update listings set status='paused', paused_reason='membership_expiry', updated_at=${pauseAt.getTime()} where id=${offer}`;
    bot.script(() => ({ ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 }));
    await sendMemberNotices(pauseAt);
    await sendMemberNotices(pauseAt);
    expect(await db`select payload->'design'->>'scenario' as scenario from membership_billing_mail where user_id=${member}`).toEqual([
      { scenario: "posts-paused" },
    ]);
  });

  it("drops a queued expiry warning if renewal superseded it before sending", async () => {
    enableTestBillingMail();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      values (${member},'canceled','hello@simbacasa.com','de','test',now(),2000,'year')`;
    const end = shift(now, 1);
    await addPeriod(end);
    await paidOffer(false);
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const { sendMembershipMail } = await import("@/lib/membership-mail");
    await sendMemberNotices(now);
    const [queued] = await db`select key from membership_billing_mail where user_id=${member}`;
    expect(queued.key).toMatch(/^membership-ending:/);
    await addPeriod(shift(end, 30), end);
    expect(await sendMembershipMail(now, member)).toBe(0);
    expect(await db`select key from membership_billing_mail where key=${queued.key}`).toEqual([]);
    expect(await db`select key from billing_email_dispatches where key=${queued.key}`).toEqual([]);
  });

  it("keeps a rejected staging email retryable without marking it sent", async () => {
    enableTestBillingMail();
    const key = `test-staging-auth:${crypto.randomUUID()}`;
    const provider = vi.fn(async () => new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", provider);
    const { sendAccountEmail } = await import("@/lib/billing-email");
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(await sendAccountEmail(key, "hello@simbacasa.com", "Synthetic", "Synthetic")).toBe(false);
    }
    expect(provider).toHaveBeenCalledTimes(1);
    expect(await db`select state from billing_email_dispatches where key=${key}`).toEqual([{ state: "retry" }]);
  });

  it("uses the launch language throughout a fallback cancellation email", async () => {
    enableTestBillingMail();
    vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.test");
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval)
      values (${member},'canceled','hello@simbacasa.com','de','test',now(),2000,'year')`;
    const key = `test-de-cancel:${crypto.randomUUID()}`;
    await db`insert into membership_billing_mail (key,user_id,kind,period_at) values (${key},${member},'cancelled',${shift(now, 7)})`;
    const deliveries: { textbody: string; htmlbody: string }[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input) !== "https://cpaas.zoho.eu/v1.1/email") throw new Error("Unexpected synthetic provider");
      deliveries.push(JSON.parse(String(init?.body)));
      return Response.json({ request_id: "mock-cancellation" });
    });
    const { sendMembershipMail } = await import("@/lib/membership-mail");
    expect(await sendMembershipMail(now, member)).toBe(1);
    expect(await sendMembershipMail(now, member)).toBe(0);
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].textbody).toContain("Your membership ends on");
    expect(deliveries[0].textbody).not.toContain("Deine Mitgliedschaft");
    expect(deliveries[0].htmlbody).toContain('lang="en"');
  });

  it("uses the combined search copy only for the corresponding published search", async () => {
    const { enqueueMembershipNotice, notifyNewPublication, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    const journey = { attempt: "2eb1e041-031e-465f-9717-c7c88ceb2002", kind: "search" as const };
    const [post] = await db`insert into housing_requests
      (seeker_id, check_in, check_out, room_type, status, created_at, updated_at)
      values (${member}, ${todayInBerlin(now) + 10}, ${todayInBerlin(now) + 20}, 'either', 'open',
      ${now.getTime()}, ${now.getTime()}) returning id`;
    await db`insert into publication_attempts (user_id, kind, attempt_id, post_id)
      values (${member}, 'search', ${journey.attempt}, ${post.id})`;
    await enqueueMembershipNotice(getDb(), member, "test-paid-search", { notice: "paid", journey });
    await Promise.all([notifyNewPublication(member, "search", post.id, undefined, journey.attempt), dispatchMembershipNotices(member)]);
    expect(bodies()).toEqual([expect.stringContaining("Your membership is active and your search is out there!")]);
    expect(JSON.stringify(bot.sends()[0].params.reply_markup)).toContain(`/requests/${post.id}`);
  });

  it("does not hold the confirmation or claim publication when a draft fails to publish", async () => {
    const { enqueueMembershipNotice, dispatchMembershipNotices } = await import("@/lib/telegram-membership");
    const journey = { attempt: "2eb1e041-031e-465f-9717-c7c88ceb2002", kind: "search" as const };
    await enqueueMembershipNotice(getDb(), member, "test-failed-publication", { notice: "paid", journey });
    await dispatchMembershipNotices(member);
    await dispatchMembershipNotices(member);
    expect(bodies()).toEqual([expect.stringContaining("You're ready to share")]);
    expect(bodies()[0]).not.toContain("your search is out there");
  });

});
