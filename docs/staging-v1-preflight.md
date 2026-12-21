# SimbaCasa V1.0 staging preflight

**Deployment held for hosted verification and migration approval.** Remote staging was checked and remains at `235b32b0bb87b42e79dc707c2cfad0be813e8fbb`. The target is [SimbaCasa staging](https://staging.simbacasa.com). No remote migration, deployment or provider delivery was performed.

## Code review branch

`release/v1.0-candidate` is for GitHub review. Its Vercel Git configuration disables automatic deployment for the branch. If a hosted build is started anyway, the build hook rejects the branch before database access or the application build. The staging pull request must stay unmerged until the hosted prerequisites below are verified.

## Local fixes and evidence

- The profile editor and onboarding accept the same seven approved lion IDs in every runtime. The production-mode profile API regression test saves each ID and reads it back through an independent PostgreSQL connection. Existing photo handling, default portrait behaviour and sticker preferences are preserved.
- The Vercel staging build hook now includes migrations through 0081. A PostgreSQL 17 and PostGIS 3.5 rehearsal started at 0076. The hook stopped without approval and left the migration ledger unchanged. With local rehearsal approval it applied all five entries. A second run without the approval setting was a no-op.
- Hosted staging account, transactional, support and billing email requires a staging sender, a dedicated provider credential, an explicit allowlist and an opt-in. The mail transport and billing queue use the same recipient rules. Reserved placeholder addresses are excluded. Outside hosted staging the existing delivery policy still applies.
- All Telegram Bot API calls, including match notices and scheduled retries, share the staging bot and chat checks. A request to an unlisted chat or to manage an unlisted user is blocked before contacting Telegram. The known production bot is refused. No live bot or recipient was used in verification.
- Staging Stripe membership calls require sandbox mode and a test key. Live webhook events are refused. Stripe Identity retains restricted test keys and named testers. Didit requires its existing test credentials and explicit staging tester IDs. The staging daily job stays off until explicitly enabled. Recurring availability reconfirmation stays disabled.
- The clean candidate excludes local screenshots and galleries, synthetic data, environment files, development-only experiments and handoff packages.

## Verification results

| Check | Result |
| --- | --- |
| Complete standard regression suite | 760 passed across 110 files |
| PostgreSQL/PostGIS integration suite | 188 passed across 31 files |
| Type checking | Passed |
| Production build | Passed with loopback PostgreSQL and synthetic authentication configuration |
| Migration rehearsal | Guarded refusal, ordered application and repeat no-op verified locally |
| Hosted migration and live delivery | Pending authorised dashboard and database access |

The initial regression run exposed a daily-cron test mock that omitted the new staging check. The mock was corrected, and the complete rerun passed. Next.js reported that local Node runs under Rosetta, which may affect build speed. The build finished successfully. Simulated provider failures in the database suite exercised retry and ambiguity handling without external delivery.

## Database verification and approval

1. In Vercel, verify that Git branch `staging` is a Preview environment, separate from the Production Branch. Confirm the staging domains and stage-only environment scope. Keep the staging scheduled workflow disabled during cutover. The deployed staging baseline predates the new delivery safeguards.
2. With the database owner's authorised read-only access, compare Vercel's `DATABASE_URL` target against the provider's staging project and connection record. Confirm the host, database name, role and region via provider metadata. Independently query `current_database()`, PostgreSQL and PostGIS versions and `applied_migrations`. Verify that the baseline matches the expected ledger through 0076 or explain any difference before proceeding. Record identifiers privately without copying a connection string or its credentials into this report. Use a direct connection suitable for transactional DDL and keep application and migration targets aligned.
3. Snapshot the verified staging database before cutover. Record the restore point and prove it can be restored to an isolated instance. Confirm restoration ownership and downtime. Pause writes for the migration window and capture representative staged finite offers, searches and sticker preferences for comparison afterwards.
4. Obtain explicit approval of the verified target, migration plan, recovery point and write pause. Then scope `STAGING_SCHEMA_APPROVED_THROUGH=0081` to the staging branch deployment. The build hook checks the branch, Preview environment, both origins, `HQ_DATABASE_HOST`, `HQ_DATABASE_NAME`, the connected database name and migration ledger. Pending migrations run under one transaction and an advisory lock. Remove the approval setting after verifying successful migration and deployment.
5. Check every ledger row and smoke-test both finite and open-ended posts before re-enabling jobs. If DDL fails inside the transaction, verify rollback and investigate before retrying. If 0081 has committed and the build or rollout fails, pause writes and prefer a forward fix. After writes resume, the old app and schema cannot safely be assumed to handle search rows with no checkout. Restore the verified snapshot only with approval and a documented plan for writes after the restore point. Avoid ad hoc destructive schema rollback.

| Migration | Change and preservation |
| --- | --- |
| 0077 | Adds structured recurring mandatory cost fields and matching invalidation. Existing price and cost text remains. |
| 0078 | Adds structured one-time mandatory costs and extends matching invalidation. Existing records remain. |
| 0079 | Adds flexible search duration fields. Historical fixed and multi-period searches retain their stored semantics and rows. |
| 0080 | Adds the first-edition sticker colour sequence and changes the default for new members. Existing member sticker preferences remain. |
| 0081 | Adds an offer's open-ended start and permits search checkout to be empty in open-ended mode. Updates relevant constraints and availability projections. Existing finite periods retain their boundaries. |

## Staging-only configuration handover

Use branch-scoped Preview variables. Keep provider switches off until Boris and Ezequiel have confirmed the isolated accounts and destinations in their dashboards.

| Owner and service | Required settings and checks |
| --- | --- |
| Vercel and database owner | `APP_ENV=staging`, `BETTER_AUTH_URL=https://staging.simbacasa.com`, `HQ_ORIGIN=https://hq-staging.simbacasa.com`, stage-only `DATABASE_URL`, `HQ_DATABASE_HOST` and `HQ_DATABASE_NAME`. Vercel supplies the branch and Preview identifiers. Set the migration approval variable only after the explicit approval above. |
| Email administrator | Use a separate ZeptoMail agent or Resend project and verified staging sender. Set `STAGING_MEMBERSHIP_EMAIL_FROM` and either `STAGING_ZEPTOMAIL_SEND_TOKEN` or `STAGING_RESEND_API_KEY`. Add only authorised test mailboxes to `STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS`, then set `STAGING_EMAIL_DELIVERY=on`. For support mail, set `SUPPORT_NOTIFICATION_ENABLED=1` and an already allowlisted `SUPPORT_TEST_INBOX`. Existing production provider variables do not enable staging delivery. |
| Telegram administrator | Use a separate test bot and private test group. Set `TELEGRAM=on`, the test `TELEGRAM_BOT_TOKEN`, matching numeric `STAGING_TELEGRAM_BOT_ID`, and `STAGING_TELEGRAM_ALLOWED_CHAT_IDS` containing only approved numeric test group and tester IDs. Set `TELEGRAM_GROUP_ID` and, when needed, `TELEGRAM_LISTINGS_TOPIC_ID` to the test group and topic. Configure the bot's webhook on the staging domain with a separate `TELEGRAM_WEBHOOK_SECRET`. Set `STAGING_TELEGRAM_DELIVERY=on` only after verifying these destinations. If Telegram sign-in is enabled, use the test bot's `TELEGRAM_CLIENT_ID` and `TELEGRAM_CLIENT_SECRET`. |
| Stripe administrator | For checkout, use an isolated Stripe sandbox and set `MEMBERSHIP_PAYMENTS=sandbox`, test `STRIPE_SECRET_KEY`, the sandbox `STRIPE_MEMBERSHIP_PRODUCT` and the sandbox endpoint's `STRIPE_WEBHOOK_SECRET`. Register the endpoint on staging. Confirm test mode for payments, webhooks, receipts and invoices. |
| Identity administrators | If testing Stripe Identity, configure `STRIPE_IDENTITY_SANDBOX_ENABLED`, `STRIPE_IDENTITY_SANDBOX_KEY`, `STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET`, `STRIPE_IDENTITY_SANDBOX_SCOPE`, `STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET` and `STRIPE_IDENTITY_SANDBOX_USER_IDS` for named synthetic testers. If testing Didit, configure `DIDIT_SANDBOX_ENABLED`, `DIDIT_SANDBOX_API_KEY`, `DIDIT_SANDBOX_APPLICATION_ID`, `DIDIT_SANDBOX_WORKFLOW_ID`, `DIDIT_SANDBOX_WEBHOOK_SECRET` and `DIDIT_SANDBOX_USER_IDS` for a test app, workflow and named synthetic testers. Register each sandbox webhook only on the staging domain. |
| GitHub and Vercel owners | Keep `STAGING_CRON_ENABLED` unset for cutover. Before enabling jobs, verify the GitHub `STAGING_CRON_SECRET` matches staging-only Vercel `CRON_SECRET`. Once the database and integrations are confirmed, set `STAGING_CRON_ENABLED=1`, run the staging workflow once and review the job results. |

## Hosted checks outstanding

Authorised hosted database, Vercel settings and provider dashboards were unavailable from this workspace. The actual staging migration ledger, backup and provider settings therefore remain unverified. Local tests use synthetic fixtures and mocked providers. After approval and deployment, verify the exact commit in Vercel and smoke-test avatar reloading, both availability modes, staging auth and eligible sandbox checkout and identity flows. Complete controlled Telegram delivery using only the verified test bot, authorised synthetic accounts and a designated test destination. Verify dates, prices, links, duplicate prevention and retries before staging acceptance.
