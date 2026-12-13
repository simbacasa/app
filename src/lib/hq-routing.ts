import { hqTestOrigin } from "./hq-policy.mjs";

const reservedHqHost = "hq.simbacasa.com";

function parseOrigin(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}

export function isDedicatedHqHost(host: string | null, env: Record<string, string | undefined> = process.env) {
  return host === reservedHqHost || Boolean(host && host === parseOrigin(env.HQ_ORIGIN)?.host);
}

export function adminLane(host: string | null, env: Record<string, string | undefined> = process.env) {
  const local = hqTestOrigin(env);
  if (local && host === local.host) return { kind: "local" as const, origin: local.origin };
  const hq = parseOrigin(env.HQ_ORIGIN);
  const primary = parseOrigin(env.BETTER_AUTH_URL);
  if (isDedicatedHqHost(host, env)) {
    if (!hq || hq.protocol !== "https:" || host !== hq.host || hq.host === primary?.host
        || env.HQ_ACCESS_MODE !== "oidc") return null;
    return { kind: "oidc" as const, origin: hq.origin };
  }
  if (env.HQ_SYNTHETIC_TEST !== "true" && primary && host === primary.host && ["https:", "http:"].includes(primary.protocol)) {
    return { kind: "legacy" as const, origin: primary.origin };
  }
  return null;
}

/** Staging and production may share a database name. Pin the runtime endpoint too. */
export function hqDatabaseTarget(env: Record<string, string | undefined> = process.env) {
  const name = env.HQ_DATABASE_NAME;
  const host = env.HQ_DATABASE_HOST;
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (!name || !host || !["postgres:", "postgresql:"].includes(url.protocol)
        || url.host !== host || decodeURIComponent(url.pathname) !== "/" + name) return null;
    return name;
  } catch {
    return null;
  }
}
