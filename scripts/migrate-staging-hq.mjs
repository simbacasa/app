import { readFile } from "node:fs/promises";
import postgres from "postgres";

const migrations = [
  "0068_hq_member_safety.sql",
  "0072_support_and_reports.sql",
  "0074_city_artwork.sql",
];
const env = process.env;

const memberOrigin = env.BETTER_AUTH_URL?.replace(/\/$/, "");
const hqOrigin = env.HQ_ORIGIN?.replace(/\/$/, "");
const stagingMember = "https://staging.simbacasa.com";
const stagingHq = "https://hq-staging.simbacasa.com";

if (env.VERCEL_GIT_COMMIT_REF === "staging" || memberOrigin === stagingMember || hqOrigin === stagingHq) {
  if (
    env.VERCEL_GIT_COMMIT_REF !== "staging" ||
    env.VERCEL_ENV !== "preview" ||
    env.VERCEL_TARGET_ENV === "production" ||
    env.APP_ENV === "production" ||
    memberOrigin !== stagingMember ||
    hqOrigin !== stagingHq
  ) throw new Error("HQ migration requires the isolated SimbaCasa staging deployment.");

  const destination = new URL(env.DATABASE_URL ?? "postgres://invalid.invalid");
  if (
    !["postgres:", "postgresql:"].includes(destination.protocol) ||
    !env.HQ_DATABASE_HOST || destination.host !== env.HQ_DATABASE_HOST ||
    !env.HQ_DATABASE_NAME || decodeURIComponent(destination.pathname) !== "/" + env.HQ_DATABASE_NAME
  ) throw new Error("HQ migration database does not match the staging HQ database configuration.");

  const sql = postgres(destination.href, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    await sql.begin(async tx => {
      const [database] = await tx`select current_database() as name`;
      if (database.name !== env.HQ_DATABASE_NAME) throw new Error("Unexpected staging database name.");
      await tx`select pg_advisory_xact_lock(hashtext(${migrations[0]}))`;
      const [previous] = await tx`select name from applied_migrations where name = '0067_membership_support_contacts.sql'`;
      if (!previous) throw new Error("The staging migration ledger is missing migration 0067.");
      for (const migration of migrations) {
        const [applied] = await tx`select name from applied_migrations where name = ${migration}`;
        if (applied) continue;
        const ddl = await readFile(new URL("../drizzle/migrations/" + migration, import.meta.url), "utf8");
        await tx.unsafe(ddl);
        await tx`insert into applied_migrations (name) values (${migration})`;
      }
    });
    console.log("Staging HQ and support migrations verified.");
  } catch (error) {
    console.error("Staging HQ or support migration failed; the staging build was stopped.", error.code ?? error.message);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
