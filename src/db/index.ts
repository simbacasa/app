import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Postgres client.
 *
 * One pooled connection per server instance, reused across requests. In
 * development Next.js reloads modules on every edit, so the client is stashed
 * on globalThis to avoid opening a new pool each time and exhausting the
 * database's connection limit.
 */
const connectionString = process.env.DATABASE_URL;

declare global {
  // eslint-disable-next-line no-var
  var __simbacasaSql: ReturnType<typeof postgres> | undefined;
}

function databaseUrl(): string {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.",
    );
  }
  return connectionString;
}

function client() {
  const url = databaseUrl();
  if (process.env.NODE_ENV === "production") {
    return postgres(url, { prepare: false });
  }
  // LOCAL: the PGlite test database (../local-db) serves every connection from
  // one engine, and queries from parallel connections get mixed up. One
  // connection avoids that; DATABASE_POOL_MAX=1 in .env.local turns it on.
  const max = Number(process.env.DATABASE_POOL_MAX) || undefined;
  globalThis.__simbacasaSql ??= postgres(url, { prepare: false, ...(max ? { max } : {}) });
  return globalThis.__simbacasaSql;
}

export function getDb() {
  return drizzle(client(), { schema });
}

/** An independently committed write must not wait on the calling transaction's pool. */
export async function withIndependentDb<T>(write: (db: ReturnType<typeof getDb>) => Promise<T>): Promise<T> {
  const sql = postgres(databaseUrl(), { prepare: false, max: 1 });
  try {
    return await write(drizzle(sql, { schema }));
  } finally {
    await sql.end();
  }
}

/** Raw SQL handle, for the hand-written search queries in src/lib/search-query.ts. */
export function getSql() {
  return client();
}

export { schema };
