# SimbaCasa HQ handover

## Existing architecture

The project already had an admin page, JSON decision endpoints, a private ID-photo route and billing exception tools. Community decisions use the users table and identity review uses the existing ID status, decision timestamps and reviewer references. Stays, reports, post distribution, member notices and billing all have existing relational records. ID photo reads were already authorised and logged. Identity review deletes the photographs before recording the result. A storage error can interrupt this workflow and needs an operational follow-up.

Previously a Telegram member session plus the is_admin flag opened the administrator pages and endpoints. The old queue also requested ID images as soon as the page loaded. Some handlers had no general audit trail and action controls could overlook a failed response. The HQ session now guards the old and new administrator entry points, including the legacy withdrawal review endpoint. ID photographs load only after an administrator opens a review.

## Local-only setup

Use a fresh loopback Postgres database named simbacasa_hq_test. Populate it with fictional accounts and synthetic posts. Never restore a production dump or copy identity documents into it. Apply the project's SQL migrations to that database. Use a private untracked environment file containing:

```dotenv
NODE_ENV=development
HQ_SYNTHETIC_TEST=true
BETTER_AUTH_URL=http://127.0.0.1:4016
DATABASE_URL=postgres://localhost:5432/simbacasa_hq_test
ID_PHOTOS_LOCAL_DISK=true
TELEGRAM_BOT_TOKEN=
STRIPE_SECRET_KEY=
R2_SECRET_ACCESS_KEY=
```

Set a fresh development Better Auth secret privately if testing ordinary member login alongside HQ. Use a different local checkout or a freshly cleared, isolated ID photo storage directory through the normal development setup. Do not copy the existing application's environment file. If you run Next.js with an untracked .env.hq.local, explicitly load it and bind to loopback:

```sh
node --env-file=.env.hq.local node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 4016
```

In a private Bash terminal, use the following to provision the initial account. The password stays out of command history, arguments and environment variables. Choose a unique password of at least 16 characters using a password manager.

```bash
read -r -s -p 'New HQ test password: ' hq_password
printf '\n'
printf '%s\n' "$hq_password" | node --env-file=.env.hq.local scripts/provision-hq.mjs create hello@simbacasa.com owner
unset hq_password
```

Open http://127.0.0.1:4016/admin/login. Create individual reviewer accounts with their own email addresses and the reviewer role. Reset a password by replacing create with reset and supplying the administrator's email. The reset revokes that account's sessions and records an audit event. The operator must independently verify a recovery request. Automated email recovery is deferred.

## Security and migration

Migration 0051 adds HQ credentials, server-side sessions, login throttling and general audit history. Existing actor references continue to point to a synthetic users row without Telegram or member credentials. Passwords use salted scrypt. Browser sessions contain independent random tokens. Only the token digest is stored in the database. Cookies are HttpOnly and SameSite Strict. HTTPS uses Secure cookies. Plain HTTP is permitted only for this loopback test. Sessions expire after four hours. Sign-out revokes the current session. Mutations check the exact HQ origin and roles are read from the database on each request.

The password-only path fails closed when the production environment is detected or when the site host, database name or integration configuration fails the local test checks. It is intentionally unavailable on hosted previews. Test identity reads and decisions reject cloud document keys. The audit table rejects updates, deletions and truncations for application users. The database owner remains a privileged operator and must not serve as the production application role.

Reviewer accounts can review applications and identity checks. Owner accounts can also access reports, member controls, billing tools, Telegram status and audit history. The combined invited-applicant action explicitly confirms both decisions and rechecks community status during the locked ID review. Existing Telegram delivery remains outside the decision transaction. No live Telegram, Stripe or R2 credentials are accepted in this workspace.

## Remaining work before launch

Production HQ and access to real applicant data remain blocked until mandatory TOTP and the security review are complete. Add authenticator enrolment, six-digit verification and single-use hashed recovery codes. Store TOTP secrets encrypted and separately from member credentials. Issue a production HQ session only after both factors succeed. Add reauthentication for enrolment, reset and sensitive operations. Test replay prevention, revoked sessions and recovery before enabling production. Add verified email-based password recovery with short-lived single-use tokens and invalidate existing sessions after a reset.

The current data has a replacement-photo workflow. General requests for more information need an agreed applicant state, notification and return path. Unknown Telegram delivery outcomes cannot safely be retried blindly. Add a supported retry workflow only for known failed deliveries. Existing billing records expose contribution amounts and subscription states. Net revenue needs invoice VAT data. The Connections view measures distinct recorded stay periods because the current model has no common arrangement identifier spanning multiple periods or a reliable link to the seeker's search. Agree the single-connection definition before using this as a launch KPI.

Complete full member detail and moderation history views, filtered operational counters and reconciliation for payments and Telegram delivery. The identity storage and retention review must confirm the deletion deadline, failure recovery, audit retention and permitted operational access with the responsible legal and security reviewers. No new retention period is assumed here.

## Verification completed

The isolated preview used a fresh in-memory Postgres-compatible database and fictitious users. All project migrations applied. The HQ migration was also tested independently for role checks and rejection of audit updates, deletions and truncations. HTTP tests covered invalid and valid login, throttling, session expiry, password reset and revocation, unauthorised photo access, the reviewer and owner boundary, request origin checks, applicant rejection and the main HQ pages. A second walkthrough used two synthetic images and verified private no-store delivery, the combined decision, removal of photo references, refusal of a repeated decision and restoration after a test suspension. Desktop, tablet and phone layouts were reviewed with synthetic records. Live Stripe and Telegram delivery were outside this test environment.
