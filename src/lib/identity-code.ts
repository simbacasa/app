/**
 * Recognises someone we removed by the name and birth date on their ID, without keeping either.
 *
 * When an ID check passes we read both once and store only keyed codes made from them. Nobody can read
 * a name from a code, but the same person gives the same code again. Every member needs one, because
 * Didit and Stripe delete their copy long before we might remove someone.
 *
 * IDENTITY_CODE_KEY is a secret of 64 hex characters, a different one per environment. If it changes,
 * older codes no longer match. A match is a note for the reviewer and never a decision.
 */
import { createHmac } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { identityCodes, identityProviderAttempts, users } from "@/db/schema";
import { readDiditIdentity } from "./didit-sandbox";
import { requireEnv } from "./env";
import { diditProvider, stripeIdentityProvider } from "./hosted-identity-policy";
import { readStripeIdentity } from "./stripe-identity-sandbox";

/** birthDate as YYYY-MM-DD. */
export type IdIdentity = { firstName: string; lastName: string; birthDate: string };

function key() {
  const value = requireEnv("IDENTITY_CODE_KEY");
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("IDENTITY_CODE_KEY must be 64 hex characters.");
  return Buffer.from(value, "hex");
}

const special: Record<string, string> = { ß: "ss", ø: "o", æ: "a", œ: "o", ł: "l", đ: "d", ð: "d", þ: "th", ı: "i" };

/** IDs, providers and people spell a name differently: Müller, Mueller and MULLER are the same here. */
function comparable(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[ßøæœłđðþı]/g, letter => special[letter])
    .replace(/[^\p{L}]/gu, "").replace(/([aou])e/g, "$1").replace(/aa/g, "a");
}

/** A real date of someone who can hold an account. */
function validBirthDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
    && date.getUTCFullYear() > 1900 && date < new Date();
}

export function identityCode({ firstName, lastName, birthDate }: IdIdentity) {
  const secret = key();
  // Middle names are often left out, so only the first of the given names counts.
  const first = comparable(firstName.trim().split(/[\s,]+/)[0]);
  const last = comparable(lastName);
  if (!validBirthDate(birthDate) || !(first || last)) return null;
  const protect = (kind: string, name: string) =>
    createHmac("sha256", secret).update(`simbacasa-identity:v1:${kind}:${birthDate}:${name}`).digest("hex");
  return {
    personCode: protect("person", `${first}:${last}`),
    firstNameCode: first ? protect("first", first) : null,
    lastNameCode: last ? protect("last", last) : null,
  };
}

export async function saveIdentityCode(userId: string, identity: IdIdentity) {
  const code = identityCode(identity);
  if (!code) return false;
  await getDb().insert(identityCodes).values({ userId, ...code })
    .onConflictDoUpdate({ target: identityCodes.userId, set: { ...code, createdAt: new Date() } });
  return true;
}

/** Which of these people have a code. */
export async function identityCodeOwners(userIds: string[]) {
  if (!userIds.length) return new Set<string>();
  const rows = await getDb().select({ userId: identityCodes.userId }).from(identityCodes).where(inArray(identityCodes.userId, userIds));
  return new Set(rows.map(row => row.userId));
}

/** An ID the team checks by hand: the reviewer types what it says while the photo is still there. */
export async function saveReviewedIdentity(userId: string, identity: IdIdentity) {
  const person = await getDb().query.users.findFirst({ columns: { idCheckStatus: true }, where: eq(users.id, userId) });
  return person?.idCheckStatus === "submitted" && await saveIdentityCode(userId, identity);
}

const awaitingCode = and(eq(identityProviderAttempts.status, "verified"), isNull(identityProviderAttempts.supersededAt),
  isNull(identityProviderAttempts.evidenceCleanupQueuedAt));

/** Reads a passed check at Didit or Stripe once. True if a code was saved. A failure never holds anyone up. */
export async function captureIdentityCode(userId: string, replace = false) {
  try {
    key(); // Without it there is no reason to ask for the name.
    if (!replace && (await identityCodeOwners([userId])).size) return false;
    const [attempt] = await getDb().select().from(identityProviderAttempts)
      .where(and(eq(identityProviderAttempts.userId, userId), awaitingCode));
    const identity = attempt?.provider === diditProvider ? await readDiditIdentity(attempt)
      : attempt?.provider === stripeIdentityProvider ? await readStripeIdentity(attempt) : null;
    return identity ? await saveIdentityCode(userId, identity) : false;
  } catch {
    // The error could quote what the provider sent, so it isn't logged.
    console.warn("Could not save an identity code.");
    return false;
  }
}

/** Daily, before the providers are asked to delete their copy: checks whose answer we couldn't read at the time. */
export async function captureMissingIdentityCodes() {
  key(); // Without it every check would be missed quietly. Here the daily job reports it.
  const missing = await getDb().select({ userId: identityProviderAttempts.userId }).from(identityProviderAttempts)
    .leftJoin(identityCodes, eq(identityCodes.userId, identityProviderAttempts.userId))
    .where(and(awaitingCode, isNull(identityCodes.userId))).limit(50);
  let saved = 0;
  for (const { userId } of missing) if (await captureIdentityCode(userId)) saved++;
  return saved;
}
