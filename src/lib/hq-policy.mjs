import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export const hqDatabase = "simbacasa_hq_test";

/** @param {Record<string, string | undefined>} env */
export function hqTestOrigin(env = process.env) {
  if (env.NODE_ENV === "production" || env.VERCEL_ENV === "production" || env.APP_ENV === "production"
      || env.HQ_SYNTHETIC_TEST !== "true" || env.TELEGRAM_BOT_TOKEN || env.STRIPE_SECRET_KEY || env.R2_SECRET_ACCESS_KEY) return null;
  try {
    const site = new URL(env.BETTER_AUTH_URL);
    const database = new URL(env.DATABASE_URL);
    if (!["http:", "https:"].includes(site.protocol) || site.username || site.password
        || !["localhost", "127.0.0.1"].includes(site.hostname)
        || !["localhost", "127.0.0.1"].includes(database.hostname)
        || !["postgres:", "postgresql:"].includes(database.protocol) || database.pathname !== `/${hqDatabase}`) return null;
    return site;
  } catch {
    return null;
  }
}

const derive = promisify(scrypt);
const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };

export async function hashHqPassword(password, salt = randomBytes(16).toString("hex")) {
  const digest = await derive(password, salt, 64, options);
  return `${salt}:${digest.toString("hex")}`;
}

export async function verifyHqPassword(password, stored) {
  const salt = stored?.split(":")[0] ?? "0".repeat(32);
  const actual = await hashHqPassword(password, salt);
  const expected = stored && Buffer.from(stored);
  return Boolean(expected && expected.length === actual.length && timingSafeEqual(expected, Buffer.from(actual)));
}
