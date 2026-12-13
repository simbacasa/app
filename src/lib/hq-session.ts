import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSql } from "@/db";
import { ForbiddenError, UnauthorizedError } from "./session";
import { hqDatabase, hqTestOrigin, verifyHqPassword } from "./hq-policy.mjs";

const sessionCookie = "simbacasa.hq.session";
const sessionSeconds = 4 * 60 * 60;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

async function allowedHost() {
  const origin = hqTestOrigin();
  if (!origin || (await headers()).get("host") !== origin.host) return null;
  const [row] = await getSql()`SELECT current_database() as name`;
  return row?.name === hqDatabase ? origin : null;
}

export async function requireHqOrigin() {
  const origin = await allowedHost();
  if (!origin || (await headers()).get("origin") !== origin.origin) throw new ForbiddenError();
  return origin;
}

export async function currentHqAdmin() {
  if (!await allowedHost()) return null;
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [admin] = await getSql()<Array<{ id: string; email: string; role: "owner" | "reviewer" }>>`
    SELECT a.user_id AS id, a.email, a.role FROM hq_sessions s
    JOIN hq_accounts a ON a.user_id = s.user_id JOIN users u ON u.id = a.user_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND NOT a.disabled AND NOT u.is_banned
  `;
  return admin ?? null;
}

export async function requireHqAdmin(ownerOnly = false) {
  const admin = await currentHqAdmin();
  if (!admin) throw new UnauthorizedError();
  if (ownerOnly && admin.role !== "owner") throw new ForbiddenError();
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
  const origin = await requireHqOrigin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || email.length > 254 || !password || password.length > 256) return false;
  if (!await claimAttempt("global", 16)) return false;
  if (!await claimAttempt(digest(email), 5)) return false;
  const sql = getSql();
  const [account] = await sql`
    SELECT a.user_id, a.password_hash FROM hq_accounts a JOIN users u ON u.id = a.user_id
    WHERE a.email = ${email} AND NOT a.disabled AND NOT u.is_banned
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
  (await cookies()).set(sessionCookie, token, {
    httpOnly: true, secure: origin.protocol === "https:", sameSite: "strict", path: "/", maxAge: sessionSeconds,
  });
  return true;
}

export async function hqSignOut() {
  await requireHqOrigin();
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) await getSql()`DELETE FROM hq_sessions WHERE token_hash = ${digest(token)}`;
  jar.delete(sessionCookie);
}
