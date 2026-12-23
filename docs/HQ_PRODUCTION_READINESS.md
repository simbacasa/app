# SimbaCasa HQ production readiness

**Audit date:** 13 December 2026

> **Update 15 December 2026:** the legacy Telegram admin path on the member host has been removed. Administration is HQ-only, so the release needs HQ staff sign-in working first. Notes below about keeping or staffing the legacy path are superseded. See [DECISIONS](DECISIONS.md#administration-only-on-hq-ezequiel-15-dec-2026).

**Release status:** The integration is implemented locally. Production promotion remains subject to staging verification and explicit approval.

## Implementation and remaining release work

The existing Next.js app now selects the admin sign-in policy by host. The canonical member host still uses the existing Better Auth session and checks the administrator and suspension flags. The HQ host requires its own workforce OIDC session. The isolated local password preview remains local. HQ reuses the current review, moderation, membership, Telegram and private ID services.

HQ uses a confidential OIDC client with authorization code and PKCE. The app verifies the ID token signature, issuer, audience, challenge, verified email and fresh MFA assertion. Staff access is bound to the provisioned issuer, subject and email. The Google configuration verifies signed `amr` and `hd` claims; the original OIDC configuration uses `acr`. The IdP must enforce MFA and return an exact, signed `acr` that represents actual MFA. Verify this with a password-only rejection test on the selected provider. The staff session is host-only, expires after four hours and checks the account and role on each request. Sensitive writes and private ID access require MFA within 15 minutes. [OAuth Security Best Current Practice](https://www.rfc-editor.org/rfc/rfc9700.html) · [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html).

| Release configuration | Setting |
| --- | --- |
| Routing and isolation | `BETTER_AUTH_URL` is the canonical existing member origin. `HQ_ORIGIN` is the separate HTTPS staff origin. Configure a separate staging HQ origin and database. `HQ_DATABASE_NAME` must match the database name. `HQ_DATABASE_HOST` must match the runtime connection’s hostname, including the port if the URL specifies one. Use distinct database hosts and credentials between environments even if their names differ. |
| Identity provider | Use the Google staging variables in the next section. HQ pins the Google endpoints and requires a separate OAuth client and callback for each environment. Keep the client secret in deployment configuration. |
| Pilot controls | Leave `HQ_WRITE_ENABLED` and `HQ_ID_PHOTOS_ENABLED` off at first. Reviewer access is limited to applications and identity review. Owners can manage membership and operations. Rate-limit the new sign-in routes at the hosting layer and enforce account protections and recovery at the IdP. |
| Database | Rehearse additive migrations through `0052_hq_federated_auth.sql` on staging. Confirm the applied migration ledger, backup and database role grants before production. Restrict changes to audit records and reconcile requested entries against business state if completion logging fails. |
| Staff operations | With an authorised operator connection, use `scripts/manage-hq-staff.mjs provision EMAIL SUBJECT owner\|reviewer` or `scripts/manage-hq-staff.mjs disable EMAIL`. The latter revokes existing sessions. Set `HQ_STAFF_DATABASE_URL`, `HQ_STAFF_DATABASE_HOST`, `HQ_DATABASE_NAME` and `HQ_OIDC_ISSUER`. A remote operator connection requires `sslmode=verify-full`. Obtain the subject from the configured IdP. Each staff actor preserves attribution for existing services and receives no ordinary sign-in or legacy admin flag. |

**Boris** confirms the workforce provider, named staff and their roles, DNS ownership and pilot approval. Confirm the staff privacy and ID access policy with the responsible reviewer before enabling real ID access.

**Ezequiel** confirms the live branch and database migration ledger, provides an isolated staging environment and configures the approved staff client, callback and hosting settings. Use staging R2, Telegram and Stripe credentials for integration tests. Confirm the reverse proxy preserves the real Host and Origin, and deploy no changes until release approval.

**Verified locally** with 431 automated tests, 26 targeted database regressions and the full migration chain on a fresh synthetic database. The separate HTTP rehearsal exercised an existing administrator approval, staff sign-in with a signed MFA assertion, callback replay rejection, password-only rejection, write and ID photo gates, staff deactivation and rendering the sign-in page. Live IdP, hosting, storage, billing and Telegram were outside this rehearsal.

**Remaining effort** is approximately one focused staging and verification session plus one short pilot and rollback session once access is available. Discovery of deployment differences, provider compatibility or storage and notification issues would increase that. The earlier 8–15 days estimated building and reviewing the architecture from the audit baseline. No live environment has been changed.

## Google Workspace staging setup and release sequence

Use managed Google Workspace accounts or Cloud Identity Free. Google signs `amr` and `auth_time` when available. HQ requires the signed `mfa` method and the exact hosted domain, then checks the provisioned issuer, subject and verified email. Account selection does not force fresh Google authentication. HQ uses the original Google authentication time and denies sensitive actions after 15 minutes. A fresh private browser window with a complete Google sign-in is the staging test for restoring access. If the real tenant does not provide usable claims reliably, keep sensitive operations on the existing workspace while evaluating a separate step-up mechanism. [Google security bundle](https://developers.google.com/identity/siwg/security-bundle) · [Google OIDC parameters](https://developers.google.com/identity/openid-connect/openid-connect#authenticationuriparameters)

1. Confirm a staging member origin and an HTTPS staging HQ origin with Ezequiel. Use a separate deployment configuration and a fresh database or schema-only clone. Keep the existing administrator path available.
2. In Google Admin, create or select individual managed accounts. Apply 2-Step Verification to the pilot staff group or organisational unit via **Security → Authentication → 2-step verification**. Verify enrollment before enforcement. Use a security key or other supported second factor with a recovery method. [Workspace 2SV setup](https://knowledge.workspace.google.com/admin/security/deploy-2-step-verification)
3. In a company-owned staging project in Google Auth Platform, choose **Internal** if all staff belong to the same organisation. Create a **Web application** client under **Clients** and register the exact staging `/admin/login/callback` redirect URI. Under **Settings → Advanced Settings**, enable session age and authentication strength claims. Check Google's publishing and verification requirements for the actual client before using it. Publishing the Google OAuth configuration does not deploy SimbaCasa HQ. Keep the production OAuth client separate. [Google security bundle setup](https://developers.google.com/identity/siwg/security-bundle#setup)
4. Scope these settings to staging and enter secrets directly in the deployment secret store.

   ```dotenv
   BETTER_AUTH_URL=https://<staging-member-host>
   BETTER_AUTH_SECRET=<staging-only>
   DATABASE_URL=<staging-runtime-connection>
   DATABASE_URL_UNPOOLED=<staging-migration-connection>
   HQ_ORIGIN=https://<staging-hq-host>
   HQ_DATABASE_HOST=<runtime-host-in-DATABASE_URL-including-port-if-present>
   HQ_DATABASE_NAME=<runtime-database-name>
   HQ_ACCESS_MODE=oidc
   HQ_OIDC_PROVIDER=google
   HQ_OIDC_ISSUER=https://accounts.google.com
   HQ_GOOGLE_HOSTED_DOMAIN=<managed-domain-as-reported-in-hd>
   HQ_OIDC_CLIENT_ID=<staging-client-id>
   HQ_OIDC_CLIENT_SECRET=<staging-only>
   HQ_WRITE_ENABLED=false
   HQ_ID_PHOTOS_ENABLED=false
   ```

5. Rehearse migrations through `0052`. Confirm each named staff member’s immutable Google subject using the staging identity flow and provision their role. Use separate Stripe sandbox credentials, Telegram bot and private group, and private R2 ID bucket for integrations. Confirm ingress rate limits and preservation of Host and Origin.
6. Verify real Google enrollment, password-only and missing-claim rejection, fresh login in a private window, reuse of an existing Google session, the 15-minute cutoff, reviewer restrictions and revocation. Verify that an ID token issued now for an older Google session leaves sensitive access blocked. The four-hour HQ session permits routine report dismissal and feedback handling when writes are enabled. Sign-in requires Google MFA within the previous 12 hours. Approvals, suspensions, listing visibility changes, billing, invitations and private ID work require MFA within 15 minutes.
7. For offboarding, run `scripts/manage-hq-staff.mjs disable EMAIL` for the authorised environment and remove the user’s provider access as appropriate. The HQ disable operation revokes existing HQ sessions immediately. A provider-side change alone does not revoke an already-issued HQ session through this implementation.
8. After explicit production approval, the Vercel project administrator adds `hq.simbacasa.com` to the existing project. If IONOS hosts authoritative DNS, the DNS owner opens **Domains & SSL → simbacasa.com → DNS → Add record → CNAME**, enters `hq` as the host and pastes the exact hostname shown by Vercel. Add a verification TXT entry only if Vercel supplies one. Leave website and mail records alone. Verify HTTPS before enabling the separate production client and begin with writes and private ID access off. [Vercel domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [IONOS CNAME instructions](https://www.ionos.de/hilfe/domains/cname-records-fuer-subdomains-konfigurieren/cname-record-fuer-eine-bestehende-subdomain-konfigurieren/)

## Findings from the original audit

GitHub reported `main` at `84adc51` and `feature/automatic-membership-renewal` at `5793393`. Main is the immediate parent of the HQ commit. Ezequiel's visible `local/search-on-gpt` tip, `46e2467`, is already in both. His visible private ID bucket handover is at `1e7c6c8`. There is no branch divergence against the fetched main at audit time. This does not establish which commit is deployed or what Ezequiel has locally. Confirm both before planning the integration branch. [GitHub comparison](https://github.com/simbacasa/app/compare/84adc51...5793393).

| Area | Current behaviour and production impact |
| --- | --- |
| Legacy administrator identity | Main uses a normal Better Auth session, explicitly checks `isAdmin` and rejects banned actors. The HQ commit removes that guard from existing admin entry points and requires a separate HQ session. Ordinary membership alone grants neither mode. |
| HQ admission | The password-only policy deliberately rejects production, requires `HQ_SYNTHETIC_TEST=true` and accepts only loopback hosts with the named `simbacasa_hq_test` database. The server verifies the database name and request host. A configured Telegram bot token, Stripe secret or R2 secret also blocks that local mode. Hosted preview is not a substitute for staging mode. |
| Operational routes | If deployed as written, current administrators lose access to `/admin`, the application and ID decision endpoint `/api/admin`, document reads under `/api/admin/id-photos`, membership exceptions, withdrawal review and the invitation access action. Report resolution, offer moderation and stay-feedback handling also use these paths. Submissions and member sign-in use separate routes, so queues can continue to build while administrators cannot process them. |
| Identity storage | HQ read and review calls explicitly require local synthetic photo keys. Accepting a production session alone would still leave private R2 photos unreadable and their reviews blocked. The existing production-compatible path already supports private R2 streaming, access logging and deletion. Keep those controls. |
| Schema | Main contains migrations through `0050`. HQ adds `0051` for accounts, sessions, throttling and audit. Accounts reference `users` and the test provisioning tool creates synthetic actors. Production must not provision those actors with that tool. Define stable staff-to-reviewer attribution before enabling writes. No migration application was checked against production. |
| Integration and audit | Existing decision services invoke Telegram after the decision. HQ's local tests do not verify live notifications, billing or object storage. General audit entries bracket most actions outside the business transaction. A successful write can therefore be followed by an audit-write failure and a misleading error. The append-only trigger covers ordinary updates and deletes but is not a substitute for restricted database grants. |
| Other changes in the same commit | HQ shares a commit with access checks, onboarding progression, publication and connection confirmations, Telegram welcome changes and presentation updates. A full branch promotion is broader than an admin release. Review the member-facing access differences separately. |
| Shared environment risk | The README says the shared Neon connection is also used by production. This is a documented risk, not a finding about actual Vercel variables. Treat the shared connection as production until Ezequiel confirms otherwise. Never use it for staging, demo sign-in, tests or synthetic seeds. |

No production database, provider dashboard or credentials were accessed. DNS ownership, the deployed SHA, actual Vercel branch rules, live Postgres roles and current integration settings remain unverified.

## Recommended architecture

Use **hq.simbacasa.com on the existing Next.js application and production database**, with host-restricted HQ routes. Keep member sign-in, public URLs and webhooks on their existing host. Preserve the current HQ screens and call the existing review, moderation and billing services behind one permission layer. Put private HQ pages and APIs behind the same server-side host and session checks. A host rewrite or hidden navigation item is not authorisation. [Vercel custom domains](https://vercel.com/docs/domains/set-up-custom-domain).

| Option | Assessment |
| --- | --- |
| Existing app and authenticated `/admin` on the main host | Lowest infrastructure cost. Suitable for the legacy workspace during the transition. A distinct hostname gives HQ cleaner session and access boundaries. |
| Existing app with a host-restricted HQ surface on a subdomain | **Recommended.** One deployment, one source of truth and one set of business rules. Requires route boundaries, scoped cookies, provider callbacks and a deployment that can keep legacy and HQ working independently. |
| Separate frontend sharing the backend | Revisit if independent release cadence becomes necessary. Adds a deployment, API contract and cross-origin auth concerns. |
| Dedicated application and backend | Justified if a mandated isolation boundary cannot be supported in the existing deployment. Adds operational and incident-response work. Even here, call the authoritative backend and keep one production member database. |

## Authentication and permissions

- Use individually invited staff identities with a verified email and mandatory MFA. Prefer an existing workforce identity provider if it can enforce phishing-resistant MFA and promptly revoke sessions. Otherwise use a maintained authentication library. Prefer WebAuthn with user verification. If the agreed first implementation is password plus TOTP, require TOTP at every new sign-in, secure enrolment and one-use recovery codes. Email can recover a password through a verified process. It must not bypass MFA. [OWASP MFA guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) · [OWASP passkey guidance](https://cheatsheetseries.owasp.org/cheatsheets/Passkey_Security_Cheat_Sheet.html).
- Separate staff authentication from Better Auth member login. Use a host-only Secure, HttpOnly cookie on the HQ domain, exact origin validation on writes, short idle and absolute timeouts, rotation after login and privilege changes, revocation on offboarding and step-up authentication for sensitive actions. Never share a parent-domain session cookie. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- Establish explicit permissions for queue review, ID photo reads, identity decisions, moderation, billing reads, billing actions and staff administration. Start with narrowly scoped role assignments. Recheck permissions and record ownership on every server request. Separate the ability to list applicants from permission to open IDs. Audit staff actor ID, reviewed record, outcome, reason and timestamp without secrets or document contents.
- Keep production staff, application runtime, migrations and audit export under separate database grants. Use a transaction for durable business decisions and their audit records. For external effects, use the existing retry or outbox patterns with idempotent event keys and a documented policy for ambiguous delivery. Monitor actor changes, sensitive reads and notification failures.
- Deliver ID images through a private, authorised, no-store route with image access logged. Do not copy IDs to HQ tables or general browser/CDN caches. Reconcile partially failed deletes and confirm retention and incident procedures before real data is available. The law and retention policy require separate owner review.

## Data and service integration

| Function | Read access | Write path and minimum integration |
| --- | --- | --- |
| Member and application queues | Required profile fields, invitations and decision status | Existing community approval and member services. Explicit reviewer attribution. No full-table exports by default. |
| Identity review | Queue metadata, then per-document authorised reads from the private ID bucket | Existing ID review service plus durable audit and deletion reconciliation. Use server-only credentials scoped to the required bucket operations. Separate listing and identity buckets. [Cloudflare R2 token permissions](https://developers.cloudflare.com/r2/api/tokens/). |
| Offers, searches and reports | Post fields, availability and moderation state. Reporter details only where justified | Existing post and moderation services with reason, authorisation and distribution synchronisation. No direct dashboard edits to member content. |
| Stripe memberships | Existing billing projection and invoice/VAT records where available | Use current Stripe and billing services for approved actions. Start HQ read-only or link to role-restricted Stripe Dashboard records. Keep webhook verification on the current backend. Use restricted keys where supported. [Stripe API keys](https://docs.stripe.com/keys). |
| Telegram | Existing stored distribution and notification outcomes | Current bot, webhook and server-side notification code. Retry known failures only. Treat ambiguous sends separately to avoid duplicate messages. Staging uses a separate bot and group. [Telegram Bot API](https://core.telegram.org/bots/api). |
| Analytics | Aggregate authoritative relational records. Restrict person-level drill-down | No writes. Current stays represent recorded periods. A single arrangement spanning several periods needs a shared identifier before reporting it as one connection. Gross subscribed contributions are not net revenue. |

### Environment variable inventory

| Purpose | Existing or proposed variable names |
| --- | --- |
| Existing member runtime | `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED` for migrations, `CRON_SECRET` |
| Existing Telegram | `TELEGRAM`, `TELEGRAM_CLIENT_ID`, `TELEGRAM_CLIENT_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_GROUP_ID`, `TELEGRAM_GROUP_INVITE_LINK`, `TELEGRAM_LISTINGS_TOPIC_ID`, `TELEGRAM_TOPICS` |
| Existing Stripe and entitlements | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MEMBERSHIP_PRODUCT`, `STRIPE_COMMUNITY_JOINING_PRICE`, the same four starting with `STRIPE_LIVE_` for real payments, `MEMBERSHIP_PAYMENTS`, project tax settings, `CHARGING_STARTS` |
| Existing R2 | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ID_BUCKET`, `NEXT_PUBLIC_PHOTOS_BASE_URL` for the public listing-photo host only |
| Local test only | `HQ_SYNTHETIC_TEST`, `ID_PHOTOS_LOCAL_DISK`, existing demo-account flags. Keep the 8-character reset exception local. Do not enable `ENABLE_LOCAL_TEST_SIGN_IN` or `TEST_SIGN_IN_CODE` in production. |
| Proposed HQ | `HQ_ORIGIN`, `HQ_ACCESS_MODE`, `HQ_WRITE_ENABLED`, provider issuer/client configuration, and separate HQ session/signing material where the authentication library needs it. If using TOTP, configure key management for the encrypted seeds. Final names depend on architecture approval. |

Keep secrets server-side and scoped per environment. Do not expose them through public configuration, browser bundles or shared preview settings. Verify actual variable ownership from provider dashboards during an authorised configuration session. [Vercel environment variable scoping](https://vercel.com/docs/environment-variables).

## Transition, release and rollback

1. **Protect existing operations first.** Start integration from the confirmed production-compatible base. Retain the main-host legacy pages and actions with their current explicit admin and ban checks. Bring in HQ behind its own host and route namespace. Use the shared business services for both paths. Avoid a combined guard that accepts a legacy session on an HQ route or falls back after HQ auth fails.
2. **Make deployment opt-in.** Recommend default-off HQ access and a separately default-off write flag. Check both on the server for every HQ route as applicable. Keep `HQ_SYNTHETIC_TEST` strictly local. Use a staffed review and an explicitly controlled deployment before promoting a Git merge. The README documents Git-triggered deployment, so confirm branch and promotion settings before merging.
3. **Prove staging isolation.** Use an empty, separately credentialed Neon project or a schema-only branch with synthetic data. Use a test R2 bucket, Stripe sandbox, separate Telegram bot/group and separate auth secrets. Validate database identity programmatically before allowing seeds, demo accounts or migrations. Test both legacy and HQ review paths independently, including mixed-auth and wrong-host requests. [Vercel deployment environments](https://vercel.com/docs/deployments/environments).
4. **Rehearse additive migration.** Audit `0050` and `0051` against Ezequiel's latest migration ledger, confirm backup and restore, then dry-run against a production-like schema. Separate migration permissions from runtime permissions. Plan additive staff attribution and audit changes that remain compatible with the legacy deployment. Do not drop or reseed production records. Do not run `db:migrate:shared` for testing.
5. **Launch in stages after approval.** Add `hq.simbacasa.com` in the hosting project and have the DNS owner publish the exact record the platform supplies. Verify HTTPS and callback URLs without changing the existing domain or webhook targets. Enrol named staff with MFA. Start with a limited read-only pilot and then enable agreed write permissions to a small cohort. Keep legacy approvals and ID checks staffed throughout. Save a separate gate for real ID access.
6. **Rollback without stopping the marketplace.** Turn HQ writes off, then disable HQ access and revoke its sessions if needed. Keep the legacy paths available. If code rollback is needed, promote the last known-good deployment against the additive schema. Reconcile already-committed actions, pending audit events and external sends. Do not restore an old database snapshot over legitimate approvals or billing writes.

## Original audit estimate and costs

| Work | Estimate |
| --- | --- |
| Legacy continuity, shared services, migration review and regression tests | 2 to 4 engineering days |
| Staff authentication, MFA, permission model, audit and session lifecycle | 3 to 6 engineering days |
| Isolated staging, DNS preparation, integration tests and rollback exercise | 3 to 5 engineering days |

Planning range **8 to 15 engineering days**, excluding provider access delays, security review and privacy approvals. Same-project hosting should avoid a separate app subscription or a duplicate production database. Expect potential staging compute/storage, staff identity licences, email recovery delivery and audit retention costs. Incremental spend may be low if existing plans cover the workload. Vercel currently lists Pro starting at US$20/month before taxes and usage charges. Confirm the current plan and any paid protection features before budgeting. [Vercel pricing](https://vercel.com/pricing) · [Neon pricing](https://neon.com/pricing).

- **Codex:** Prepare a narrow integration branch after approval. Preserve both routing surfaces, implement the approved staff authentication and permissions, extend tests and document the rollback rehearsal.
- **Ezequiel:** Confirm the deployed SHA, current branches and applied migration ledger. Review overlap in session handling, join and ID review, Telegram events and visibility rules. Confirm Git promotion rules, Postgres grants, provider ownership and staging endpoints. Supply names and scopes of required secrets without sharing their values in Git or chat.
- **Boris:** Approve the subdomain approach, staff identity provider or MFA method, initial named administrators and role policy. Confirm who owns DNS, budget and production promotion. Approve privacy and retention decisions with the appropriate reviewer before enabling live document access.

### Decisions for approval

1. Confirm host routing and staging on the existing Vercel project.
2. Staff identity provider and mandatory MFA method. Prefer verified WebAuthn over password plus TOTP where the team can support it.
3. Which admins retain legacy access, which may view IDs and who can enable production writes.
4. Production pilot and rollback authority, audit retention and ID deletion/retention policy.

### Production readiness checklist

- [ ] Verify deployed SHA and no unintended production promotion on push or merge.
- [ ] Legacy approval, rejection, ID access, review and billing actions pass on staging with HQ off.
- [ ] Production build denies all isolated test passwords, test accounts and local photo paths.
- [ ] HQ denies member-only sessions, wrong hosts, revoked staff, missing MFA and wrong roles.
- [ ] Review and test CSRF, session fixation, rate limits, recovery, privilege escalation and authorised document reads.
- [ ] Confirm isolated credentials, database identity, private buckets, audit grants and deletion recovery.
- [ ] Reconcile approved and rejected decisions, Telegram success/failure, idempotency and billing reads without live side effects during staging.
- [ ] Exercise feature flag rollback and restore the legacy workspace against the additive migration.
- [ ] Complete security/privacy review, obtain release approval and confirm named owners are available.

### Handover for Ezequiel

Keep the deployed admin workflow on its current, explicitly authorised path. The current HQ commit cannot replace it in production. Confirm the released SHA and migration ledger, then build integration from that base with a separate HQ route scope. Keep the shared database out of staging. Reuse the current private ID bucket and notification services in production only after the staff MFA, audit and least-privilege model is reviewed. Add the subdomain and enable writes only after the legacy regression and rollback checks pass.
