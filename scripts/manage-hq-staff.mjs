import { randomUUID } from "node:crypto";
import postgres from "postgres";

const [mode, inputEmail, subject, role, ...extra] = process.argv.slice(2);
const email = inputEmail?.trim().toLowerCase();
const { HQ_STAFF_DATABASE_URL, HQ_DATABASE_NAME, HQ_STAFF_DATABASE_HOST, HQ_OIDC_ISSUER } = process.env;
let target, issuer;
try {
  target = new URL(HQ_STAFF_DATABASE_URL);
  issuer = new URL(HQ_OIDC_ISSUER);
} catch {
  // The target and issuer must both be explicit.
}
const loopback = ["localhost", "127.0.0.1"].includes(target?.hostname);
const validMode = mode === "provision" ? Boolean(subject?.trim() && subject.length <= 255 && ["owner", "reviewer"].includes(role))
  : mode === "disable" && !subject;
if (!target || !["postgres:", "postgresql:"].includes(target.protocol)
    || target.hostname !== HQ_STAFF_DATABASE_HOST || !HQ_DATABASE_NAME
    || decodeURIComponent(target.pathname) !== "/" + HQ_DATABASE_NAME
    || (!loopback && target.searchParams.get("sslmode") !== "verify-full")
    || !issuer || issuer.protocol !== "https:" || issuer.search || issuer.hash || issuer.username || issuer.password
    || !validMode || extra.length || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Supply the explicit HQ database host, name and operator URL, staff issuer, and either provision EMAIL SUBJECT ROLE or disable EMAIL.");
  process.exit(1);
}

const sql = postgres(HQ_STAFF_DATABASE_URL, { max: 1, prepare: false });
try {
  const [database] = await sql`SELECT current_database() AS name`;
  if (database?.name !== HQ_DATABASE_NAME) throw new Error("Unexpected database");
  await sql.begin(async (tx) => {
    let actor;
    if (mode === "provision") {
      actor = `hq_${randomUUID()}`;
      await tx`INSERT INTO users (id, email, name, member_status)
        VALUES (${actor}, ${actor + "@example.invalid"}, ${email}, 'pending')`;
      await tx`INSERT INTO hq_accounts (user_id, email, role, oidc_issuer, oidc_subject)
        VALUES (${actor}, ${email}, ${role}, ${HQ_OIDC_ISSUER}, ${subject})`;
    } else {
      const [account] = await tx`UPDATE hq_accounts SET disabled = true
        WHERE email = ${email} AND oidc_issuer = ${HQ_OIDC_ISSUER} RETURNING user_id`;
      if (!account) throw new Error("No matching staff identity");
      actor = account.user_id;
      await tx`DELETE FROM hq_sessions WHERE user_id = ${actor}`;
    }
    await tx`INSERT INTO hq_audit (actor_id, action, target)
      VALUES (${actor}, ${"operator-staff-" + mode}, ${actor})`;
  });
  console.log(mode === "provision" ? "Staff identity provisioned." : "Staff identity disabled and sessions revoked.");
} catch {
  console.error("Staff operation failed. Check the target database, migrations and staff identity.");
  process.exitCode = 1;
} finally {
  await sql.end();
}
