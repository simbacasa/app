import { getSql } from "../src/db";
import { seedRefusal } from "../src/lib/seed-guard";

async function main() {
  const refusal = seedRefusal(process.env.DATABASE_URL, { VERCEL_ENV: process.env.VERCEL_ENV, APP_ENV: process.env.APP_ENV });
  if (refusal) throw new Error(refusal);
  const hostname = new URL(process.env.DATABASE_URL!).hostname;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) throw new Error("Local database required.");

  const sql = getSql();
  try {
    await sql`
      insert into users (id, email, name)
      values
        ('demo_fresh_applicant_alex', 'fresh-applicant-alex@example.invalid', 'Alex'),
        ('demo_fresh_applicant_sam', 'fresh-applicant-sam@example.invalid', 'Sam'),
        ('demo_fresh_applicant_ines', 'fresh-applicant-ines@example.invalid', 'Ines'),
        ('demo_fresh_applicant_remy', 'fresh-applicant-remy@example.invalid', 'Remy')
      on conflict (id) do nothing
    `;
    await sql`
      update users set invited_by_id = 'u_anna'
      where (id, email) in (
        ('demo_fresh_applicant_alex', 'fresh-applicant-alex@example.invalid'),
        ('demo_fresh_applicant_sam', 'fresh-applicant-sam@example.invalid'),
        ('demo_fresh_applicant_ines', 'fresh-applicant-ines@example.invalid'),
        ('demo_fresh_applicant_remy', 'fresh-applicant-remy@example.invalid')
      ) and invited_by_id is null and telegram_id is null and member_status = 'pending'
      and onboarding_profile_at is null
      and exists (select 1 from users where id = 'u_anna' and member_status = 'member' and not is_banned)
    `;
    await sql`
      insert into users (id, email, name, member_status, id_check_status, id_checked_at,
        onboarding_profile_at, house_rules_accepted_at, onboarding_completed_at)
      values
        ('demo_host_mira', 'demo_host_mira@example.invalid', 'Mira', 'member', 'verified', now(), now(), now(), now()),
        ('demo_host_jules', 'demo_host_jules@example.invalid', 'Jules', 'member', 'verified', now(), now(), now(), now()),
        ('demo_host_lina', 'demo_host_lina@example.invalid', 'Lina', 'member', 'verified', now(), now(), now(), now()),
        ('demo_host_noah', 'demo_host_noah@example.invalid', 'Noah', 'member', 'verified', now(), now(), now(), now())
      on conflict (id) do nothing
    `;
    console.log("Four approved hosts and four untouched application accounts are available through local test sign-in.");
  } finally {
    await sql.end();
  }
}

void main();
