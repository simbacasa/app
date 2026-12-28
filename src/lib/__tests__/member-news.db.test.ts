import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { getDb } from "@/db";

const mail = vi.hoisted(() => ({ account: vi.fn(async (..._: unknown[]) => true), billing: vi.fn(async (..._: unknown[]) => true) }));
vi.mock("@/lib/billing-email", async original => ({ ...await original<typeof import("@/lib/billing-email")>(),
  sendAccountEmail: mail.account, sendBillingEmail: mail.billing }));

const person = "itest_member_news";
const inbox = "hello@simbacasa.com";
const day = 86_400_000;
const busy = (retry_after: number) => ({ ok: false as const, description: "Too Many Requests", error_code: 429, parameters: { retry_after } });

describe.skipIf(!hasTestDatabase)("news a person has to hear", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let bot: ReturnType<typeof fakeTelegram>;
  const bodies = () => bot.sends().map(call => String(call.params.text));
  const scenarios = () => mail.account.mock.calls.map(call => (call[4] as { scenario: string }).scenario);

  beforeEach(async () => {
    await cleanup(db);
    mail.account.mockClear(); mail.billing.mockClear();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
    bot = fakeTelegram();
    await createUser(db, person, { telegramId: 990101 });
    await db`update users set account_email=${inbox}, account_email_verified_at=now() where id=${person}`;
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  const applying = () => db`update users set member_status='pending', join_requested_at=now(),
    application_followup_question='Who do you know?', application_followup_requested_at=now() where id=${person}`;

  it("emails a question, a retry and a decline only when Telegram can't deliver", async () => {
    const { onApplicationFollowup, onIdChecked, onMemberRejected } = await import("@/lib/bot");
    await applying();
    await onApplicationFollowup(person);
    expect(bodies()).toHaveLength(1);
    expect(mail.account).not.toHaveBeenCalled();

    await db`update users set telegram_id=null where id=${person}`;
    await db`delete from bot_notices where user_id=${person}`;
    await onApplicationFollowup(person);
    await db`update users set id_check_status='rejected', id_checked_at=now() where id=${person}`;
    await onIdChecked(person, "rejected");
    await onMemberRejected(person);
    expect(bodies()).toHaveLength(1);
    expect(scenarios()).toEqual(["application-followup", "identity-retry", "application-declined"]);
    expect(new Set(mail.account.mock.calls.map(call => call[0])).size).toBe(3);
  });

  it("emails when Telegram says it is blocked, and never an unconfirmed address", async () => {
    const { onApplicationFollowup } = await import("@/lib/bot");
    await applying();
    bot.script(() => ({ ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 }));
    await onApplicationFollowup(person);
    expect(scenarios()).toEqual(["application-followup"]);
    mail.account.mockClear();
    await db`update users set account_email_verified_at=null where id=${person}`;
    await onApplicationFollowup(person);
    expect(mail.account).not.toHaveBeenCalled();
  });

  it("sends a message Telegram was too busy for on the next daily run, once", async () => {
    const { onMemberApproved, retryApplicationNews } = await import("@/lib/bot");
    await db`update users set community_activation_required=true, community_entry_source='invitation', join_requested_at=now(),
      community_approved_at=now(), account_email_required=true, account_email_verified_at=null where id=${person}`;
    bot.script(() => busy(300));
    await onMemberApproved(person);
    expect(bodies()).toHaveLength(1);
    bot.script(() => undefined);
    await retryApplicationNews();
    await retryApplicationNews();
    expect(bodies()).toHaveLength(2);
    expect(bodies()[1]).toContain("You're nearly in!");
  });

  it("says once that unchecked ID photos were deleted, by email without Telegram, and not after a new check", async () => {
    const { retryApplicationNews } = await import("@/lib/bot");
    await db`update users set member_status='pending', id_check_status='none' where id=${person}`;
    await db`insert into bot_notices (user_id, notice_key, outcome) values (${person}, 'id-photos-expired:now', 'sending')`;
    bot.script(() => busy(300));
    await retryApplicationNews();
    bot.script(() => undefined);
    await retryApplicationNews();
    await retryApplicationNews();
    expect(bodies()).toHaveLength(2);
    expect(bodies()[1]).toContain("Please verify your identity again.");

    await db`delete from bot_notices where user_id=${person} and outcome='sent'`;
    await db`update users set telegram_id=null where id=${person}`;
    await retryApplicationNews();
    expect(scenarios()).toEqual(["id-photos-expired"]);

    mail.account.mockClear();
    await db`update users set id_check_status='verified' where id=${person}`;
    await retryApplicationNews();
    expect(mail.account).not.toHaveBeenCalled();
  });

  it("waits briefly when Telegram asks for a short pause", async () => {
    const { onApplicationSubmitted } = await import("@/lib/bot");
    let refused = false;
    bot.script(() => refused ? undefined : (refused = true, busy(1)));
    await onApplicationSubmitted(person);
    expect(bodies()).toHaveLength(2);
    expect(await db`select outcome from bot_notices where user_id=${person}`).toEqual([{ outcome: "sent" }]);
  });

  it("offers a refused approval email again, and leaves old approvals alone", async () => {
    const { retryApplicationNews } = await import("@/lib/bot");
    const approve = (daysAgo: number) => db`update users set community_activation_required=true, community_entry_source='invitation',
      join_requested_at=now(), community_approved_at=${new Date(Date.now() - daysAgo * day)} where id=${person}`;
    await approve(1);
    await retryApplicationNews();
    expect(scenarios()).toEqual(["ready-to-join"]);
    mail.account.mockClear();
    await approve(8);
    await db`update users set id_checked_at=now() where id=${person}`;
    await retryApplicationNews();
    expect(mail.account).not.toHaveBeenCalled();
  });

  it("tells the member about a confirmed invitation request once", async () => {
    const { announceSharedInvitation, retrySharedInvitationNews } = await import("@/lib/shared-invitation-requests");
    const offer = await createListing(db, person, "published");
    const add = async (status: string) => {
      const id = crypto.randomUUID();
      await db`insert into shared_post_invitation_requests (id, offer_id, owner_id, first_name, email, note, token_digest, status, expires_at)
        values (${id}, ${offer}, ${person}, 'Kim', ${`${id}@example.test`}, 'Hi', ${id}, ${status}, ${new Date(Date.now() + 30 * day)})`;
      return id;
    };
    await announceSharedInvitation(await add("unverified"));
    expect(bodies()).toEqual([]);
    await announceSharedInvitation(await add("pending"));
    await retrySharedInvitationNews();
    expect(bodies()).toEqual([expect.stringContaining("Kim would like to join!")]);
    expect(bodies()[0]).toContain("“Hi”");
    // Outsiders write these words, so nothing in them may become a link in our bot's message.
    const sneaky = await add("pending");
    await db`update shared_post_invitation_requests set first_name='evil.example', note='Look at https://evil.example' where id=${sneaky}`;
    await announceSharedInvitation(sneaky);
    expect(bodies()[1]).toContain("Someone would like to join!");
    expect(bodies()[1]).not.toContain("evil");
    expect(JSON.stringify(bot.sends()[1].params.reply_markup)).toContain(`/invite/request/${sneaky}`);
  });

  it("welcomes a new member once, with the way into the group only if they aren't in it", async () => {
    const { onCommunityActivated, retryApplicationNews } = await import("@/lib/bot");
    const link = "https://t.me/+itest";
    vi.stubEnv("TELEGRAM_GROUP_ID", "-100900");
    const activate = () => db`update users set community_activation_required=true, community_entry_source='invitation', join_requested_at=now(),
      community_approved_at=now(), community_activated_at=now(), bot_dm_status='unknown' where id=${person}`;
    const restart = async () => { await db`delete from bot_notices where user_id=${person}`; await activate(); };
    const buttons = () => (bot.sends().at(-1)!.params.reply_markup as { inline_keyboard: { text: string; url: string }[][] }).inline_keyboard.flat();
    let place = "left";
    let blocked = false;
    bot.script(call => call.method === "sendMessage" && blocked
      ? { ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 } : undefined);
    bot.answer(call => call.method === "getMe" ? { id: 1 } : call.method === "createChatInviteLink" ? { invite_link: link, creates_join_request: true }
      : call.method === "getChatMember" ? { status: call.params.user_id === 1 ? "administrator" : place } : undefined);

    await activate();
    await onCommunityActivated(person);
    await onCommunityActivated(person);
    await retryApplicationNews();
    expect(bodies()).toEqual([expect.stringContaining("Telegram group")]);
    expect(buttons()).toEqual([{ text: "Join the Telegram group", url: link }, { text: "Explore SimbaCasa", url: expect.stringContaining("/sign-in") }]);

    place = "member";
    await restart();
    await onCommunityActivated(person);
    expect(bodies()).toHaveLength(2);
    expect(bodies()[1]).not.toContain("Telegram group");
    expect(buttons()).toHaveLength(1);
    expect(mail.account).not.toHaveBeenCalled();

    place = "left";
    blocked = true;
    await restart();
    await onCommunityActivated(person);
    expect(scenarios()).toEqual(["telegram-group"]);
    expect(mail.account.mock.calls[0]).toEqual([expect.any(String), inbox, "Join our Telegram group",
      expect.stringMatching(/\/telegram-group$/), expect.objectContaining({ actionUrl: expect.stringMatching(/\/telegram-group$/) })]);
    expect(JSON.stringify(mail.account.mock.calls)).not.toContain(link);
    await retryApplicationNews();
    expect(new Set(mail.account.mock.calls.map(call => call[0])).size).toBe(1);
  });

  it("answers questions, a declined applicant and an approved one honestly", async () => {
    const { handleUpdate } = await import("@/lib/bot");
    vi.stubEnv("TELEGRAM_GROUP_ID", "-100900");
    const write = (text: string) => handleUpdate({ update_id: 1, message: { chat: { id: 990101, type: "private" }, from: { id: 990101 }, text } });
    await write("/start");
    await write("How do I cancel?");
    expect(bodies()[0]).toContain("We'll keep you posted here.");
    expect(bot.sends()[1].params).toMatchObject({ reply_markup: { inline_keyboard: [[{ text: "Contact us", url: expect.stringMatching(/\/contact$/) }]] } });
    const join = () => handleUpdate({ update_id: 2, chat_join_request: { chat: { id: -100900 }, from: { id: 990101 }, user_chat_id: 990101 } });
    await db`update users set member_status='rejected' where id=${person}`;
    await join();
    expect(bodies()[2]).toContain("couldn’t approve your application");
    expect(bodies()[2]).toContain("/contact");
    await db`update users set member_status='member', community_activation_required=true where id=${person}`;
    await join();
    expect(bodies()[3]).toContain("Finish joining");
  });

  it("gives the same seven days in every message about a failed payment", async () => {
    for (const [key, value] of Object.entries({ MEMBERSHIP_PAYMENTS: "sandbox", STRIPE_SECRET_KEY: "sk_test_mock", STRIPE_WEBHOOK_SECRET: "whsec_mock",
      STRIPE_MEMBERSHIP_PRODUCT: "prod_mock", ZEPTOMAIL_SEND_TOKEN: "test", APP_ENV: "staging", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: inbox })) vi.stubEnv(key, value);
    const { sendMembershipMail } = await import("@/lib/membership-mail");
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const { billingDate } = await import("@/lib/membership-contract");
    const failed = new Date();
    const offline = billingDate(new Date(failed.getTime() + 7 * day), "en");
    const offer = await createListing(db, person, "published");
    await db`insert into listing_publication_entitlements (user_id, kind, post_id, source) values (${person}, 'offer', ${offer}, 'paid')`;
    await db`insert into publishing_memberships (user_id, starts_at, ends_at, source) values (${person}, ${new Date(failed.getTime() - 365 * day)}, ${failed}, 'payment')`;
    await db`insert into membership_billing (user_id,status,email,locale,consent_version,consent_at,contribution_cents,billing_interval,failed_invoice_id,failed_period_at,grace_until)
      values (${person},'past_due',${inbox},'en','test',now(),2000,'year','in_news',${failed},${new Date(failed.getTime() + 14 * day)})`;
    await db`insert into membership_billing_mail (key,user_id,kind,period_at) values ('failed:in_news',${person},'failed',${failed})`;

    await sendMembershipMail(failed);
    expect(mail.billing.mock.calls.at(-1)![3]).toContain(`stay online until ${offline}`);
    await sendMemberNotices(new Date(failed.getTime() + 5 * day));
    expect(bodies().at(-1)).toContain(`stay online until ${offline}`);
    expect(bodies().at(-1)).toContain("payment details");
    await sendMembershipMail(new Date(failed.getTime() + 7 * day + 1000));
    expect(mail.billing).toHaveBeenCalledTimes(2);
    expect(mail.billing.mock.calls.at(-1)![3]).toContain("your paid posts are now offline");
    expect(mail.billing.mock.calls.at(-1)![3]).toContain("/profile/membership");
  });

  it("queues one email for a recovered payment and one for a withdrawn cancellation", async () => {
    const { dispatchMembershipNotices, enqueueMembershipNotice } = await import("@/lib/telegram-membership");
    await enqueueMembershipNotice(getDb(), person, "recovered:in_news", { notice: "recovered" });
    await enqueueMembershipNotice(getDb(), person, "reactivated:news", { notice: "continued" });
    await dispatchMembershipNotices(person);
    await dispatchMembershipNotices(person);
    expect(bodies().toSorted()).toEqual([expect.stringContaining("All sorted!"), expect.stringContaining("Glad you're staying!")]);
    expect(await db`select payload->'design'->>'scenario' as scenario from membership_billing_mail where user_id=${person} order by 1`)
      .toEqual([{ scenario: "membership-continued" }, { scenario: "renewal-recovered" }]);
  });
});
