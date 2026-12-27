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
import { currentHqAdmin, requireHqAdmin, requireHqWrite, requireHqIdentityAccess, hqCanReadConcerns, hqFreshOwner } from "../hq-session";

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
  it("gives a Telegram admin no access on the member site", async () => {
    request(memberHost);
    vi.stubEnv("HQ_ACCESS_MODE", "off");
    mocks.currentUser.mockResolvedValue({ id: "telegram-admin", isAdmin: true, isBanned: false });
    await expect(currentHqAdmin()).resolves.toBeNull();
    await expect(requireHqWrite(true)).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocks.currentUser).not.toHaveBeenCalled();
    expect(mocks.sql).not.toHaveBeenCalled();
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

  it("allows enabled writes for the whole session, with no fresh sign-in window", async () => {
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    staffSession("owner", new Date(Date.now() - 3 * 60 * 60_000));
    await expect(requireHqWrite(true)).rejects.toBeInstanceOf(ForbiddenError);
    vi.stubEnv("HQ_WRITE_ENABLED", "true");
    mocks.sql.mockResolvedValueOnce([{ name: "test_database" }]);
    staffSession("owner", new Date(Date.now() - 3 * 60 * 60_000));
    await expect(requireHqWrite(true)).resolves.toMatchObject({ lane: "oidc", role: "owner" });
  });

  it("lets a signed-in staff member read without enabling identity photos", async () => {
    staffSession();
    const admin = await requireHqAdmin();
    expect(() => requireHqIdentityAccess(admin)).toThrow();
    vi.stubEnv("HQ_ID_PHOTOS_ENABLED", "true");
    expect(() => requireHqIdentityAccess(admin)).not.toThrow();
  });
});

it("requires a real and recent MFA assertion for sensitive owner actions", () => {
  vi.stubEnv("HQ_WRITE_ENABLED", "true");
  const now = Date.now();
  const owner = { id: "staff", email: "staff@example.com", role: "owner", lane: "oidc", mfaAt: new Date(now) } as const;
  expect(hqFreshOwner(owner, now)).toBe(false);
  expect(hqFreshOwner({ ...owner, freshMfaAt: new Date(now - 600_001) }, now)).toBe(false);
  expect(hqFreshOwner({ ...owner, freshMfaAt: new Date(now - 600_000) }, now)).toBe(true);
  expect(hqFreshOwner({ ...owner, role: "reviewer", freshMfaAt: new Date(now) }, now)).toBe(false);
});

it("reads a fresh sign-in the way the database returns it, as text", async () => {
  vi.stubEnv("HQ_WRITE_ENABLED", "true");
  const at = new Date(Date.now() - 60_000);
  mocks.cookies.mockResolvedValue({ get: () => ({ value: "a".repeat(64) }) });
  mocks.sql.mockResolvedValueOnce([{ name: "test_database" }])
    .mockResolvedValueOnce([{ id: "staff", role: "owner", mfaAt: at.toISOString(), freshMfaAt: at.toISOString() }]);
  const admin = await requireHqAdmin();
  expect(admin.freshMfaAt).toEqual(at);
  expect(hqFreshOwner(admin)).toBe(true);
});

describe("concerns about a stay", () => {
  const person = (email: string, role: "owner" | "reviewer" = "owner") => ({ email, role });
  it("are for the named owners, or every owner until someone is named", () => {
    expect(hqCanReadConcerns(person("a@example.com"), {})).toBe(true);
    expect(hqCanReadConcerns(person("a@example.com", "reviewer"), {})).toBe(false);
    const env = { HQ_CONCERN_HANDLERS: " A@example.com , b@example.com" };
    expect(hqCanReadConcerns(person("a@example.com"), env)).toBe(true);
    expect(hqCanReadConcerns(person("c@example.com"), env)).toBe(false);
    expect(hqCanReadConcerns(person("b@example.com", "reviewer"), env)).toBe(false);
  });
});
