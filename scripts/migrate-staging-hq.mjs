import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { addStagingSampleHomes } from "./staging-sample-homes.mjs";
import { addStagingSamplePictures } from "./staging-sample-pictures.mjs";
import { addStagingTestApplicants } from "./staging-test-applicants.mjs";

const migrations = [
  "0068_hq_member_safety.sql",
  "0072_support_and_reports.sql",
  "0074_city_artwork.sql",
  "0075_noticeglobe_destinations.sql",
  "0076_profile_stickers.sql",
  "0077_recurring_mandatory_cost.sql",
  "0078_one_time_mandatory_cost.sql",
  "0079_flexible_search_duration.sql",
  "0080_first_edition_sticker_defaults.sql",
  "0081_open_ended_availability.sql",
  "0082_shared_post_invitation_requests.sql",
  "0083_invitation_connection_visibility.sql",
  "0084_search_alert_channels.sql",
  "0085_telegram_listing_sharing.sql",
  "0086_search_alert_multiple_channels.sql",
  "0087_public_sharing_opt_in.sql",
  "0088_report_outdated_posts.sql",
  "0089_search_alert_consents.sql",
  "0090_search_alert_edit_matches.sql",
  "0091_publishing_drafts.sql",
  "0092_data_retention.sql",
  "0093_identity_codes.sql",
  "0094_after_a_match.sql",
  "0095_review_replies.sql",
  "0096_guests_record_stays.sql",
  "0097_ask_with_telegram.sql",
  "0098_saved_posts.sql",
  "0099_swap_only_homes.sql",
  "0100_house_guides.sql",
];
const env = process.env;

if (env.VERCEL_GIT_COMMIT_REF === "release/v1.0-candidate") {
  throw new Error("The V1.0 release candidate branch is for code review only.");
}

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
        if (migration.startsWith("0083") && env.STAGING_CONNECTION_SCHEMA_APPROVED !== "0083") {
          throw new Error("Invitation connection visibility requires separate approval for staging migration 0083.");
        }
        if (migration.startsWith("0082") && env.STAGING_SHARED_POST_SCHEMA_APPROVED !== "0082") {
          throw new Error("Shared post invitation requests require separate approval for staging migration 0082.");
        }
        const number = migration.slice(0, 4);
        if (number >= "0077" && number !== "0082" && number !== "0083" && (env.STAGING_SCHEMA_APPROVED_THROUGH ?? "") < number) {
          throw new Error(`Staging migration ${number} requires STAGING_SCHEMA_APPROVED_THROUGH=${number} or later, after approval.`);
        }
        const ddl = await readFile(new URL("../drizzle/migrations/" + migration, import.meta.url), "utf8");
        await tx.unsafe(ddl);
        await tx`insert into applied_migrations (name) values (${migration})`;
      }
    });
    console.log("Staging migrations verified.");
    // Test data only, so a problem here never stops the build. People first, so they get a picture too.
    await addStagingTestApplicants(sql).then(
      added => console.log("Staging test applicants added:", added),
      error => console.error("Staging test applicants were not added.", error.code ?? error.message),
    );
    await addStagingSampleHomes(sql).then(
      added => console.log("Staging sample homes:", added),
      error => console.error("Staging sample homes were not added.", error.code ?? error.message),
    );
    await addStagingSamplePictures(sql).then(
      added => console.log("Staging sample pictures:", added),
      error => console.error("Staging sample pictures were not added.", error.code ?? error.message),
    );
  } catch (error) {
    console.error("Staging HQ or support migration failed; the staging build was stopped.", error.code ?? error.message);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
