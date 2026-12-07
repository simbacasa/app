/**
 * Guard for scripts/seed.ts, which TRUNCATEs every table and creates test
 * members (one of them an admin for local testing).
 *
 * It must never run against a shared or production database by accident, so
 * it refuses anything but a database on this computer unless the caller says
 * so explicitly, and refuses production deployments outright.
 */
export const SEED_OVERRIDE_VAR = "SEED_ALLOW_NON_LOCAL_DATABASE";
export const SEED_OVERRIDE_VALUE = "i-understand-this-erases-data";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Why the seed must not run against this database, or null if it may. */
export function seedRefusal(
  databaseUrl: string | undefined,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (!databaseUrl) return "DATABASE_URL is not set. Copy .env.example to .env.local first.";
  if (env.VERCEL_ENV === "production" || env.APP_ENV === "production") {
    return "Refusing to seed: this is a production environment.";
  }
  let host: string;
  try {
    host = new URL(databaseUrl).hostname;
  } catch {
    return "Refusing to seed: DATABASE_URL isn't a valid URL.";
  }
  if (LOCAL_HOSTS.has(host)) return null;
  if (env[SEED_OVERRIDE_VAR] === SEED_OVERRIDE_VALUE) return null;
  return `Refusing to seed ${host}: seeding erases every table. It only runs against a database on this computer. `
    + `For an isolated test database elsewhere, set ${SEED_OVERRIDE_VAR}=${SEED_OVERRIDE_VALUE}.`;
}
