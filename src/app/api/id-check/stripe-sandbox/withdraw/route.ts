import { and, eq, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { identityProviderAttempts, users } from "@/db/schema";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { queueSandboxAccountCleanup } from "@/lib/identity-provider";
import { stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import { stripeIdentitySandboxConfig } from "@/lib/stripe-identity-sandbox";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  const config = stripeIdentitySandboxConfig();
  if (!origin || !config) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user || !config.testers.has(user.id)) return new Response(null, { status: 403 });
  const attempts = identityProviderAttempts;
  const tasks = await getDb().transaction(async tx => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update");
    const now = new Date();
    const queued = await queueSandboxAccountCleanup(tx, user.id, now, [stripeIdentityProvider]);
    await tx.update(attempts).set({ status: "expired", failureReason: null, resolvedAt: now })
      .where(and(eq(attempts.userId, user.id), eq(attempts.provider, stripeIdentityProvider), isNull(attempts.supersededAt),
        or(eq(attempts.status, "pending"), eq(attempts.failureReason, "retryable"), eq(attempts.failureReason, "unsupported-document"))));
    return queued;
  });
  if (tasks.length) await processDeletionCleanup(tasks);
  const target = new URL("/verify", origin);
  if ((await request.formData()).get("lang") === "de") target.searchParams.set("lang", "de");
  return Response.redirect(target, 303);
}
