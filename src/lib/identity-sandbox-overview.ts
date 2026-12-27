import { and, asc, desc, eq, inArray, isNotNull, ne, notInArray, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { identityProviderAttempts, identitySandboxRequests, users, type User } from "@/db/schema";
import { diditProvider, hostedIdentityProviders, providerSwitchAction, stripeIdentityProvider } from "./hosted-identity-policy";

export async function identitySandboxOverview(userIds: string[]) {
  const db = getDb();
  const attempts = identityProviderAttempts;
  const [history, manual] = userIds.length ? await Promise.all([
    db.select({
      userId: attempts.userId, id: attempts.id, provider: attempts.provider, status: attempts.status,
      failureReason: attempts.failureReason, createdAt: attempts.createdAt, supersededAt: attempts.supersededAt,
      expiresAt: attempts.expiresAt, resolvedAt: attempts.resolvedAt, providerObservedAt: attempts.providerObservedAt, retries: attempts.hostedRetries, queued: attempts.evidenceCleanupQueuedAt, cleaned: attempts.evidenceCleanupCompletedAt,
      redactionRequested: sql<boolean>`exists (select 1 from deletion_cleanup c
        where c.kind='stripe_identity_sandbox' and c.ref = ${attempts.providerApplicationId}::text || ':' || ${attempts.sessionRef}
          and c.provider_requested_at is not null)`,
    }).from(attempts).where(inArray(attempts.userId, userIds)).orderBy(desc(attempts.createdAt)),
    db.select().from(identitySandboxRequests).where(inArray(identitySandboxRequests.userId, userIds)),
  ]) : [[], []];
  const byUser = new Map<string, typeof history>();
  for (const row of history) {
    const entries = byUser.get(row.userId) ?? [];
    entries.push(row);
    byUser.set(row.userId, entries);
  }
  return { history: byUser, requests: new Map(manual.map(entry => [entry.userId, entry])) };
}

/** Everyone who asked for a manual identity check and hasn't sent their photos yet, oldest first. */
export async function manualIdentityRequests() {
  return getDb().select({ id: users.id, name: users.name, telegramHandle: users.telegramHandle, email: users.accountEmail,
    requestedAt: identitySandboxRequests.manualRequestedAt })
    .from(identitySandboxRequests).innerJoin(users, eq(identitySandboxRequests.userId, users.id))
    .where(and(isNotNull(identitySandboxRequests.manualRequestedAt), notInArray(users.idCheckStatus, ["verified", "submitted"]),
      ne(users.memberStatus, "rejected"), eq(users.isBanned, false)))
    .orderBy(asc(identitySandboxRequests.manualRequestedAt));
}

function estimate(envName: string, count: number) {
  const value = process.env[envName];
  if (!value || !/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value) * count;
  return Number.isFinite(amount) ? amount : null;
}

export async function identitySandboxStats() {
  const db = getSql();
  const result = await db<{
    provider: string; starts: number; verified: number; retries: number; switches: number; verification_seconds: number | null;
  }[]>`
    with ranked as (
      select provider, status, resolved_at, created_at, hosted_retries,
        lag(provider) over (partition by user_id order by created_at, id) previous
      from identity_provider_attempts where provider in ${db([...hostedIdentityProviders])}
    )
    select provider, count(*)::int as starts,
      count(*) filter (where status = 'verified')::int as verified,
      (count(*) filter (where previous = provider) + coalesce(sum(hosted_retries),0))::int as retries,
      count(*) filter (where previous is not null and previous <> provider)::int as switches,
      round(avg(extract(epoch from resolved_at - created_at)) filter (where status = 'verified'))::int as verification_seconds
    from ranked group by provider
  `;
  return result.map(row => ({ ...row, estimate: estimate(
    row.provider === stripeIdentityProvider ? "STRIPE_IDENTITY_ESTIMATED_COST_USD" : "DIDIT_IDENTITY_ESTIMATED_COST_USD", row.starts,
  ) }));
}

export type ProviderSwitch = { id: string; name: string | null; at: Date; passed: boolean };

/** People who told us Didit didn't work for them and moved to Stripe, so the team can ask what happened. */
export async function identityProviderSwitches(): Promise<ProviderSwitch[]> {
  const rows = await getSql()<ProviderSwitch[]>`
    select u.id, u.name, max(a.created_at) as at,
      coalesce(u.id_check_status = 'verified' and u.id_verification_method = 'stripe', false) as passed
    from hq_audit a join users u on u.id = a.target
    where a.action = ${providerSwitchAction}
    group by u.id order by max(a.created_at) desc limit 50
  `;
  // Raw queries return timestamps as text once Drizzle has used the connection.
  return rows.map(row => ({ ...row, at: new Date(row.at) }));
}

export const identitySandboxProviderLabels: Record<string, string> = {
  [diditProvider]: "Didit",
  [stripeIdentityProvider]: "Stripe Identity",
};

const methods = { manual: "SimbaCasa team", didit: "Didit", stripe: "Stripe Identity" };

export function identityMethodLabel(person: Pick<User, "idCheckStatus" | "idVerificationMethod">) {
  return person.idCheckStatus === "verified" && person.idVerificationMethod ? ` with ${methods[person.idVerificationMethod]}` : "";
}
