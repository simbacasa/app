/**
 * Fixtures for *.db.test.ts. Only ever touches rows whose ids start with
 * "itest_", and only in the disposable TEST_DATABASE_URL database.
 */
import postgres from "postgres";

export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

export function testSql() {
  return postgres(process.env.DATABASE_URL!, { prepare: false, max: Number(process.env.DATABASE_POOL_MAX) || 4, onnotice: () => {} });
}

export async function createUser(
  sql: postgres.Sql, id: string,
  extra: Partial<{ telegramId: number; handle: string | null; isAdmin: boolean; image: string | null;
    idDocKey: string | null; idSelfieKey: string | null; idCheckStatus: string; accountEmailRequired: boolean }> = {},
) {
  await sql`INSERT INTO users (id, email, name, telegram_id, telegram_handle, member_status, is_admin,
      image, id_doc_key, id_selfie_key, id_check_status, onboarding_profile_at, house_rules_accepted_at, account_email_required, community_activation_required)
    VALUES (${id}, ${id + "@test.invalid"}, ${"Test " + id}, ${extra.telegramId ?? null},
      ${extra.handle === undefined ? "@" + id : extra.handle}, 'member', ${extra.isAdmin ?? false},
      ${extra.image ?? null}, ${extra.idDocKey ?? null}, ${extra.idSelfieKey ?? null},
      ${extra.idCheckStatus ?? "verified"}, now(), now(), ${extra.accountEmailRequired ?? false}, false)`;
}

export async function createListing(sql: postgres.Sql, hostId: string, status = "archived", title = "Test room") {
  const now = Date.now();
  const [row] = await sql<{ id: number }[]>`INSERT INTO listings
      (host_id, title, address, lat, lng, location, price_per_night_cents, price_night_cents, room_type, flatmate_count,
       status, created_at, updated_at, mandatory_costs)
    VALUES (${hostId}, ${title}, 'Teststraße 1, 12043 Berlin', 52.48, 13.43,
      ST_GeogFromText('SRID=4326;POINT(13.43 52.48)'), 3000, 3000, 'shared', 1, ${status}, ${now}, ${now}, 'None')
    RETURNING id`;
  const today = Math.floor(now / 86_400_000);
  await sql`INSERT INTO availability_blocks (listing_id, start_day, end_day) VALUES (${row.id}, ${today + 10}, ${today + 40})`;
  return row.id;
}

export async function createRequest(sql: postgres.Sql, seekerId: string, status = "closed") {
  const now = Date.now();
  const today = Math.floor(now / 86_400_000);
  const [row] = await sql<{ id: number }[]>`INSERT INTO housing_requests
      (seeker_id, check_in, check_out, room_type, status, created_at, updated_at)
    VALUES (${seekerId}, ${today + 10}, ${today + 40}, 'either', ${status}, ${now}, ${now}) RETURNING id`;
  return row.id;
}

export async function cleanup(sql: postgres.Sql) {
  // Concerns about a stay outlive the accounts.
  await sql`DELETE FROM stay_feedback WHERE kept_details->>'about' LIKE '%itest\\_%'`;
  await sql`DELETE FROM users WHERE id LIKE 'itest\\_%'`;
}
