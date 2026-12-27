import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSql } from "@/db";
import { ForbiddenError, UnauthorizedError } from "./session";
import { hqDatabase, verifyHqPassword } from "./hq-policy.mjs";

import { adminLane, hqDatabaseTarget } from "./hq-routing";
import { reportError } from "./report-error";

const localCookie = "simbacasa.hq.session";
const staffCookie = "__Host-simbacasa-hq";
type Admin = { id: string; email: string; role: "owner" | "reviewer"; lane: "local" | "oidc"; mfaAt?: Date; freshMfaAt?: Date | null };
export const requestAdminLane = async () => adminLane((await headers()).get("host"));
const sessionSeconds = 4 * 60 * 60;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function allowedLane() {
  const lane = await requestAdminLane();
  if (!lane) return lane;
  const expected = lane.kind === "local" ? hqDatabase : hqDatabaseTarget();
  if (!expected) return null;
  const [row] = await getSql()`SELECT current_database() as name`;
  return row?.name === expected ? lane : null;
}

export async function requireHqOrigin() {
  const lane = await allowedLane();
  if (!lane || (await headers()).get("origin") !== lane.origin) throw new ForbiddenError();
  return lane;
}

export async function currentHqAdmin(): Promise<Admin | null> {
  const lane = await allowedLane();
  if (!lane) return null;
  const token = (await cookies()).get(lane.kind === "local" ? localCookie : staffCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = getSql();
  const [admin] = lane.kind === "local" ? await db<Array<Omit<Admin, "lane">>>`
    SELECT a.user_id AS id, a.email, a.role FROM hq_sessions s
    JOIN hq_accounts a ON a.user_id = s.user_id JOIN users u ON u.id = a.user_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND NOT a.disabled
      AND NOT u.is_banned AND a.password_hash IS NOT NULL
  ` : await db<Array<Omit<Admin, "lane">>>`
    SELECT a.user_id AS id, a.email, a.role, s.mfa_at AS "mfaAt", s.fresh_mfa_at AS "freshMfaAt" FROM hq_sessions s
    JOIN hq_accounts a ON a.user_id = s.user_id JOIN users u ON u.id = a.user_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND NOT a.disabled
      AND NOT u.is_banned AND a.oidc_issuer = ${process.env.HQ_OIDC_ISSUER ?? ""}
      AND s.auth_method = 'oidc' AND s.mfa_at IS NOT NULL
  `;
  // Raw queries return timestamps as text.
  const date = (value?: Date | string | null) => value ? new Date(value) : undefined;
  return admin ? { ...admin, mfaAt: date(admin.mfaAt), freshMfaAt: date(admin.freshMfaAt), lane: lane.kind } : null;
}

export async function requireHqAdmin(ownerOnly = false) {
  const admin = await currentHqAdmin();
  if (!admin) throw new UnauthorizedError();
  if (ownerOnly && admin.role !== "owner") throw new ForbiddenError();
  return admin;
}

export function hqCanReadIdentity(admin: Admin) {
  return admin.lane !== "oidc" || process.env.HQ_ID_PHOTOS_ENABLED === "true";
}

export function requireHqIdentityAccess(admin: Admin) {
  if (!hqCanReadIdentity(admin)) throw new ForbiddenError();
}

/**
 * Concerns about a stay are for the people who handle them: the owners named in HQ_CONCERN_HANDLERS
 * (email addresses, separated by commas). Until someone is named, every owner sees them, so none is missed.
 */
export function hqCanReadConcerns(admin: Pick<Admin, "email" | "role">, env: Record<string, string | undefined> = process.env) {
  const named = (env.HQ_CONCERN_HANDLERS ?? "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  return admin.role === "owner" && (!named.length || named.includes(admin.email.toLowerCase()));
}

/** Routine HQ writes use the existing staff session and deployment permission. */
export function hqCanWrite(admin: Admin) {
  return admin.lane !== "oidc" || process.env.HQ_WRITE_ENABLED === "true";
}

export async function requireHqWrite(ownerOnly = false) {
  await requireHqOrigin();
  const admin = await requireHqAdmin(ownerOnly);
  if (!hqCanWrite(admin)) throw new ForbiddenError();
  return admin;
}

export function hqFreshOwner(admin: Admin, now = Date.now()) {
  if (admin.role !== "owner" || !hqCanWrite(admin)) return false;
  if (admin.lane === "local") return true; // Local HQ is restricted to its dedicated fixture database.
  const age = admin.freshMfaAt ? now - admin.freshMfaAt.getTime() : Infinity;
  return age >= 0 && age <= 10 * 60_000;
}

export async function requireHqFreshOwner() {
  const admin = await requireHqWrite(true);
  if (!hqFreshOwner(admin)) throw new ForbiddenError();
  return admin;
}

export async function hqPageAdmin(ownerOnly = false) {
  const admin = await currentHqAdmin();
  if (!admin) redirect("/admin/login");
  if (ownerOnly && admin.role !== "owner") redirect("/admin");
  return admin;
}

export async function recordHqAudit(actor: string, action: string, target: string | null = null, reason: string | null = null) {
  await getSql()`INSERT INTO hq_audit (actor_id, action, target, reason) VALUES (${actor}, ${action}, ${target}, ${reason})`;
}

/** A committed operation must retain its successful response even if its audit outcome write fails. */
export async function recordHqOutcome(actor: string, action: string, target: string) {
  try {
    await recordHqAudit(actor, action, target);
  } catch (error) {
    console.error("Could not record HQ action outcome", { action });
    reportError(error, "HQ log");
  }
}

async function claimAttempt(bucket: string, limit: number) {
  const [row] = await getSql()`
    INSERT INTO hq_login_limit AS l (bucket, window_start, attempts) VALUES (${bucket}, now(), 1)
    ON CONFLICT (bucket) DO UPDATE SET
      window_start = CASE WHEN l.window_start <= now() - interval '15 minutes' THEN now() ELSE l.window_start END,
      attempts = CASE WHEN l.window_start <= now() - interval '15 minutes' THEN 1 ELSE l.attempts + 1 END
    WHERE l.window_start <= now() - interval '15 minutes' OR l.attempts < ${limit}
    RETURNING attempts
  `;
  return Boolean(row);
}

export async function hqSignIn(form: FormData) {
  const lane = await requireHqOrigin();
  if (lane.kind !== "local") return false;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || email.length > 254 || !password || password.length > 256) return false;
  if (!await claimAttempt("global", 16)) return false;
  if (!await claimAttempt(digest(email), 5)) return false;
  const sql = getSql();
  const [account] = await sql`
    SELECT a.user_id, a.password_hash FROM hq_accounts a JOIN users u ON u.id = a.user_id
    WHERE a.email = ${email} AND NOT a.disabled AND NOT u.is_banned AND a.password_hash IS NOT NULL
  `;
  const valid = await verifyHqPassword(password, account?.password_hash);
  if (!account || !valid) return false;

  await hqSignOut();
  const token = randomBytes(32).toString("hex");
  await sql.begin(async (tx) => {
    await tx`DELETE FROM hq_sessions WHERE expires_at <= now()`;
    await tx`DELETE FROM hq_login_limit WHERE window_start < now() - interval '1 day'`;
    await tx`INSERT INTO hq_sessions (token_hash, user_id, expires_at)
      VALUES (${digest(token)}, ${account.user_id}, now() + ${sessionSeconds} * interval '1 second')`;
    await tx`INSERT INTO hq_audit (actor_id, action) VALUES (${account.user_id}, 'sign-in')`;
  });
  (await cookies()).set(localCookie, token, {
    httpOnly: true, secure: lane.origin.startsWith("https:"), sameSite: "strict", path: "/", maxAge: sessionSeconds,
  });
  return true;
}

type Tx = import("postgres").TransactionSql;

/**
 * Anyone in the SimbaCasa Google organisation is staff: Google already proved the
 * domain (hd) and two-step sign-in. The Admin console is the staff list. A known
 * address or Google ID that was disabled, or that now belongs to someone else, stays out.
 */
async function enrolDomainStaff(tx: Tx, identity: { issuer: string; subject: string; email: string }) {
  const domain = process.env.HQ_GOOGLE_HOSTED_DOMAIN?.trim().toLowerCase();
  if (process.env.HQ_OIDC_PROVIDER !== "google" || !domain || !identity.email.endsWith("@" + domain)) return null;
  const [known] = await tx`SELECT 1 FROM hq_accounts
    WHERE email = ${identity.email} OR (oidc_issuer = ${identity.issuer} AND oidc_subject = ${identity.subject})`;
  if (known) return null;
  const actor = `hq_${randomBytes(16).toString("hex")}`;
  await tx`INSERT INTO users (id, email, name, member_status)
    VALUES (${actor}, ${actor + "@example.invalid"}, ${identity.email}, 'pending')`;
  await tx`INSERT INTO hq_accounts (user_id, email, role, oidc_issuer, oidc_subject)
    VALUES (${actor}, ${identity.email}, 'owner', ${identity.issuer}, ${identity.subject})`;
  await tx`INSERT INTO hq_audit (actor_id, action, target) VALUES (${actor}, 'staff-enrolled', ${actor})`;
  return { user_id: actor };
}

export async function issueFederatedHqSession(identity: { issuer: string; subject: string; email: string; mfaAt: Date; freshMfaAt?: Date | null }) {
  const lane = await allowedLane();
  if (lane?.kind !== "oidc") throw new ForbiddenError();
  const token = randomBytes(32).toString("hex");
  const jar = await cookies();
  const prior = jar.get(staffCookie)?.value;
  await getSql().begin(async (tx) => {
    const [found] = await tx`
      SELECT a.user_id FROM hq_accounts a JOIN users u ON u.id = a.user_id
      WHERE a.oidc_issuer = ${identity.issuer} AND a.oidc_subject = ${identity.subject}
        AND a.email = ${identity.email} AND NOT a.disabled AND NOT u.is_banned
      FOR UPDATE OF a
    `;
    const account = found ?? await enrolDomainStaff(tx, identity);
    if (!account) throw new ForbiddenError();
    if (prior) await tx`DELETE FROM hq_sessions WHERE token_hash = ${digest(prior)}`;
    await tx`DELETE FROM hq_sessions WHERE expires_at <= now()`;
    await tx`INSERT INTO hq_sessions (token_hash, user_id, expires_at, auth_method, mfa_at, fresh_mfa_at)
      VALUES (${digest(token)}, ${account.user_id}, now() + ${sessionSeconds} * interval '1 second', 'oidc', ${identity.mfaAt.toISOString()}::timestamptz, ${identity.freshMfaAt?.toISOString() ?? null}::timestamptz)`;
    await tx`INSERT INTO hq_audit (actor_id, action) VALUES (${account.user_id}, 'mfa-sign-in')`;
  });
  jar.set(staffCookie, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: sessionSeconds });
}

export async function hqSignOut() {
  const lane = await requireHqOrigin();
  const cookie = lane.kind === "oidc" ? staffCookie : localCookie;
  const jar = await cookies();
  const token = jar.get(cookie)?.value;
  if (token) await getSql()`DELETE FROM hq_sessions WHERE token_hash = ${digest(token)}`;
  if (lane.kind === "oidc") {
    jar.set(cookie, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  } else {
    jar.delete(cookie);
  }
}
