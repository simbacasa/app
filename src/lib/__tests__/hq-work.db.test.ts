import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import postgres from "postgres";

vi.mock("server-only", () => ({}));
// Outside a request React's cache has nowhere to keep the result.
vi.mock("react", async original => ({ ...(await original<typeof import("react")>()), cache: <T,>(fn: T) => fn }));

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
const ids = ["itest_hqwork_host", "itest_hqwork_ready", "itest_hqwork_unready"];
const clean = async () => {
  await sql`DELETE FROM telegram_posts WHERE post_key IN (SELECT 'offer:' || id FROM listings WHERE host_id=${ids[0]}) OR post_key='offer:99999999'`;
  await sql`DELETE FROM listings WHERE host_id=${ids[0]}`;
  await sql`DELETE FROM users WHERE id IN ${sql(ids)}`;
};

describe("what waits for the team", () => {
  beforeAll(clean);
  afterAll(async () => { await clean(); await sql.end(); });

  it("counts what we can decide now, and leaves out Telegram posts of homes that are gone", async () => {
    const { hqOpenWork } = await import("../hq-work");
    const before = await hqOpenWork(true, true);
    for (const id of ids) await sql`INSERT INTO users (id,email,name,member_status,join_requested_at,community_activation_required,
        community_entry_source,onboarding_profile_at,house_rules_accepted_at,onboarding_completed_at,account_email,account_email_verified_at,id_check_status,id_checked_at)
      VALUES (${id},${id + "@example.invalid"},${id},${id === ids[0] ? "member" : "pending"},now(),true,'telegram',now(),now(),now(),
        ${id + "@example.com"},now(),${id === ids[2] ? "none" : "verified"},now())`;
    await sql`INSERT INTO membership_support_contacts (user_id) VALUES (${ids[0]})`;
    const add = async (status: string) => {
      const [row] = await sql`INSERT INTO listings (host_id,title,address,lat,lng,location,price_per_night_cents,price_night_cents,room_type,status,created_at,updated_at)
        VALUES (${ids[0]},'Test','Berlin',52.5,13.4,ST_MakePoint(13.4,52.5)::geography,5000,5000,'entire',${status},${Date.now()},${Date.now()}) RETURNING id`;
      await sql`INSERT INTO telegram_posts (post_key,state) VALUES (${"offer:" + row.id},'unknown')`;
    };
    await add("published");
    await add("archived");
    await sql`INSERT INTO telegram_posts (post_key,state) VALUES ('offer:99999999','failed')`;

    const after = await hqOpenWork(true, true);
    expect(after.applications - before.applications).toBe(1);
    expect(after.contacts - before.contacts).toBe(1);
    expect(after.telegram - before.telegram).toBe(1);

    const reviewer = await hqOpenWork(false, false);
    expect(reviewer.applications).toBe(after.applications);
    expect([reviewer.support, reviewer.reports, reviewer.stays, reviewer.contacts, reviewer.telegram]).toEqual([0, 0, 0, 0, 0]);
  });
});
