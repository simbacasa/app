import { networkInterfaces } from "node:os";

/**
 * This computer's addresses on the local network (e.g. 192.168.178.114), so
 * a phone on the same Wi-Fi can open the dev server. Development only: the
 * published site never uses these.
 */
export function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i!.address);
}

/** Trust aliases of the configured loopback server only during local development. */
export function developmentTrustedOrigins(baseUrl: string | undefined): string[] {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL_ENV) return [];
  const origins = new Set(["http://localhost:4000", ...lanAddresses().map(ip => `http://${ip}:4000`)]);
  if (!baseUrl) return [...origins];
  try {
    const url = new URL(baseUrl);
    const loopbacks = ["localhost", "127.0.0.1", "[::1]"];
    if ((url.protocol === "http:" || url.protocol === "https:") && loopbacks.includes(url.hostname)) {
      for (const host of loopbacks) {
        url.hostname = host;
        origins.add(url.origin);
      }
    }
  } catch {
    // Invalid configuration is handled by Better Auth.
  }
  return [...origins];
}
