# Account drafts staging preflight

Drafts have their own owner-scoped table. They do not appear in listing or search queries, use a publishing slot, or enqueue notifications. The snapshot can hold incomplete form values and references to the owner’s existing uploads. Saving does not bypass any publishing checks. Publishing retires the snapshot in the same transaction that writes the post and records its idempotency key. A deleted or published draft leaves a marker with no form data so a stale tab cannot recreate it. Account deletion removes these markers as well.

Existing browser-tab snapshots are read if they match the editor and can be saved into the account from there. There is no server-side import of existing browser-tab data. The payment return still uses the original browser-tab handoff with the same draft ID and revision. Existing uploaded photographs continue to use the private access path.

## Hosted sequencing

1. The staging review branch includes Ezequiel’s morning commit `8d7c386`, which adds the approved Search Alerts edit-matching changes and their migration `0090`. The release review branch is based on `4faabe1`, which already contains its own Search Alert migration `0090`. The release branch is for review and is excluded from deployment.
2. Before rollout, the authorised database operator verifies the staging target, recovery point, migration ledger and table presence using the read-only SQL below. If a table exists without its ledger row or a row exists without its table, reconcile that discrepancy before deployment.
3. Keep the draft changes on the GitHub review branches until Ezequiel authorises the rollout. After authorisation, the Vercel administrator scopes `STAGING_SCHEMA_APPROVED_THROUGH=0091` to **Preview → staging**. Keep the existing staging origin, database-target and dedicated `0082` and `0083` safeguards. The staging review branch lists `0090` before `0091`. The normal build hook applies only missing migrations in that order, in one transaction under an advisory lock. Verify the served commit and both ledger rows before removing the temporary approval variable.
4. `0090` creates the Search Alert edit-match table and references existing listings and searches. `0091` creates the publishing draft table and references existing users. The schemas are independent. If the hosted ledger already includes `0090`, the hook skips it.
5. On staging, save incomplete offers and searches, reopen them from My Posts in a separate session, and confirm a second account cannot open either draft. Verify photos, two-tab conflicts, close and delete confirmations, and both responsive footer rows. Stop before publishing unless controlled staging notification destinations have been verified.
6. After staging acceptance, integrate the reviewed draft change into the release candidate and update PR #7.

```sql
BEGIN READ ONLY;
SELECT current_database();
SELECT name, applied_at
FROM applied_migrations
WHERE name LIKE '0089%' OR name LIKE '0090%' OR name LIKE '0091%'
ORDER BY name;
SELECT to_regclass('public.match_notification_edit_matches') AS alert_matches,
       to_regclass('public.publishing_drafts') AS drafts;
ROLLBACK;
```

The Vercel dashboard opened at sign-in in both browser sessions. No authenticated Vercel project session or authorised hosted database connection was available to check the ledger or set approval. Staging and the release candidate are unchanged pending this check.

If staging must roll back, restore the previous application revision and leave the table and migration ledger intact. That revision cannot show account drafts, but their saved data remains recoverable when the application is redeployed. Do not drop the table or remove uploaded objects as part of rollback. Draft retirement does not directly delete uploaded objects, so it cannot remove an image used by a published post. Any future orphan cleanup must preserve keys referenced by active drafts.

## Local evidence

- The migration chain applied to a disposable PGlite/PostGIS database. A separate upgrade from `0089` to `0091` preserved a pre-existing search and its Search Alert consent row.
- Four database integration checks passed for owner isolation and photo metadata, revision conflicts and delete retries, transactional rollback, and duplicate publication prevention.
- The regular regression suite passed all 837 tests. Type checking and the local production build passed.
- Hosted migration, hosted acceptance and physical-device checks remain pending.
- Chrome verified the footer for both forms at 320, 375, 390, 430, 768 and 1440 px, including existing German layouts. A fresh browser session reopened an offer, a second account could not open it, and Review → Back retained the selected city, dates and text for both flows. The offer review used a bundled sample photograph served in the test browser.

The refreshed staging hook rehearsal passed in a disposable database. Approval through `0089` refused `0091` and left the ledger unchanged. With local test approval through `0091`, the hook applied only `0091`; rerunning it was a no-op. A separate local transaction successfully ran the migration SQL in `0090`, then `0091` order. Both earlier prepared branches passed type checking. The draft-only rehearsal predates the morning staging commit, which added `0090` to the staging hook.
