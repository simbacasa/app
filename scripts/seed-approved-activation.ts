import { getSql } from "../src/db";
import { seedRefusal } from "../src/lib/seed-guard";

async function main() {
  const refusal = seedRefusal(process.env.DATABASE_URL, process.env);
  if (refusal) throw new Error(refusal);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL!).hostname)) {
    throw new Error("Local database required.");
  }

  const sql = getSql();
  try {
    // Use synthetic addresses and leave activation, contribution and publishing membership unset.
    const outsideLaunch = new Date("2026-01-01T12:00:00.000Z");
    await sql`
      insert into users (
        id, email, name, account_email, account_email_verified_at,
        member_status, id_check_status, id_checked_at, community_entry_source,
        community_approved_at, community_activation_required, community_launch_waived_at,
        join_requested_at, onboarding_profile_at, house_rules_accepted_at
      ) values
        ('demo_approved_unpaid_robin', 'robin@example.invalid', 'Robin', 'robin@example.invalid', now(),
          'member', 'verified', now(), 'invitation', now(), true, null, ${outsideLaunch}, now(), now()),
        ('demo_approved_unconfirmed_ellis', 'ellis@example.invalid', 'Ellis', 'ellis@example.invalid', now(),
          'member', 'verified', now(), 'invitation', now(), true, now(), now(), now(), now())
      on conflict (id) do nothing
    `;
    console.log("Local activation fixtures: Robin (unpaid), Ellis (free activation unconfirmed).");
  } finally {
    await sql.end();
  }
}

void main();
