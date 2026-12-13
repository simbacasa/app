import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: vi.fn(), cookies: vi.fn(), sql: vi.fn(), currentUser: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: mocks.headers, cookies: mocks.cookies }));
vi.mock("@/db", () => ({ getSql: () => mocks.sql }));
vi.mock("../session", () => ({
  currentUser: mocks.currentUser,
  UnauthorizedError: class UnauthorizedError extends Error {},
  ForbiddenError: class ForbiddenError extends Error {},
}));

import { ForbiddenError } from "../session";
import { currentHqAdmin, requireHqAdmin, requireHqWrite, requireHqIdentityAccess } from "../hq-session";

const memberHost = "simbacasa.com";
const hqHost = "hq.simbacasa.com";
const request = (host: string, origin = "https://" + host) =>
  mocks.headers.mockResolvedValue(new Headers({ host, origin }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", "https://" + memberHost);
  vi.stubEnv("HQ_ORIGIN", "https://" + hqHost);
  vi.stubEnv("HQ_ACCESS_MODE", "oidc");
  vi.stubEnv("HQ_DATABASE_NAME", "test_database");
  vi.stubEnv("HQ_DATABASE_HOST", "staging-db.example");
  vi.stubEnv("DATABASE_URL", "postgres://test@staging-db.example/test_database");
  vi.stubEnv("HQ_SYNTHETIC_TEST", "false");
  vi.stubEnv("HQ_WRITE_ENABLED", "");
  vi.stubEnv("HQ_ID_PHOTOS_ENABLED", "");
  request(hqHost);
  mocks.cookies.mockResolvedValue({ get: () => undefined });
});
afterEach(() => vi.unstubAllEnvs());

function staffSession(role = "owner", mfaAt = new Date()) {
  mocks.cookies.mockResolvedValue({ get: (name: string) => name === "__Host-simbacasa-hq" ? { value: "a".repeat(64) } : undefined });
  mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]).mockResolvedValueOnce([{ id: "staff", role, mfaAt }]);
}

describe("HQ authorization boundaries", () => {
  it("allows an existing legacy admin without querying HQ tables", async () => {
    request(memberHost);
    vi.stubEnv("HQ_ACCESS_MODE", "off");
    mocks.currentUser.mockResolvedValue({ id: "legacy", isAdmin: true, isBanned: false });
    await expect(requireHqWrite(true)).resolves.toMatchObject({ id: "legacy", lane: "legacy" });
    expect(mocks.sql).not.toHaveBeenCalled();
  });

  it("does not grant legacy access to a banned admin", async () => {
    request(memberHost);
    mocks.currentUser.mockResolvedValue({ id: "legacy", isAdmin: true, isBanned: true });
    await expect(currentHqAdmin()).resolves.toBeNull();
  });

  it("never tries the member session on the dedicated host", async () => {
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    mocks.currentUser.mockResolvedValue({ isAdmin: true });
    await expect(currentHqAdmin()).resolves.toBeNull();
    expect(mocks.currentUser).not.toHaveBeenCalled();
  });

  it("fails closed on a database identity mismatch", async () => {
    mocks.sql.mockResolvedValueOnce([{ name: "different_database" }]);
    await expect(currentHqAdmin()).resolves.toBeNull();
    expect(mocks.cookies).not.toHaveBeenCalled();
  });

  it("rejects the wrong database endpoint even if its database name matches", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://test@other-db.example/test_database");
    await expect(currentHqAdmin()).resolves.toBeNull();
    expect(mocks.sql).not.toHaveBeenCalled();
  });

  it("blocks reviewers from owner actions", async () => {
    staffSession("reviewer");
    await expect(requireHqAdmin(true)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("blocks cross-origin writes, even on the legacy route", async () => {
    request(memberHost, "https://different.example");
    await expect(requireHqWrite()).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.currentUser).not.toHaveBeenCalled();
  });

  it("allows enabled writes with fresh MFA and blocks stale MFA", async () => {
    vi.stubEnv("HQ_WRITE_ENABLED", "true");
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    staffSession();
    await expect(requireHqWrite(true)).resolves.toMatchObject({ lane: "oidc", role: "owner" });
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    staffSession("owner", new Date(Date.now() - 16 * 60_000));
    await expect(requireHqWrite(true)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows enabled routine work after the freshness window expires", async () => {
    vi.stubEnv("HQ_WRITE_ENABLED", "true");
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    staffSession("owner", new Date(Date.now() - 60 * 60_000));
    await expect(requireHqWrite(true, false)).resolves.toMatchObject({ lane: "oidc", role: "owner" });
  });

  it("lets a signed-in staff member read without enabling identity photos", async () => {
    staffSession();
    const admin = await requireHqAdmin();
    expect(() => requireHqIdentityAccess(admin)).toThrow();
    vi.stubEnv("HQ_ID_PHOTOS_ENABLED", "true");
    expect(() => requireHqIdentityAccess(admin)).not.toThrow();
  });
});
