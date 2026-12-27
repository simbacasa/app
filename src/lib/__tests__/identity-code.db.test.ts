/** Recognising a removed member by their ID, with simulated Didit and Stripe answers and made-up people. */
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { captureIdentityCode, captureMissingIdentityCodes, identityCode, saveIdentityCode, saveReviewedIdentity, type IdIdentity } from "../identity-code";
import { recordIdentityProviderEvent } from "../identity-provider";
import { removedMatches } from "../member-removal";

const stripe = vi.hoisted(() => ({ retrieve: vi.fn() }));
vi.mock("stripe", async load => {
  const { default: SDK } = await load<typeof import("stripe")>();
  return { default: class extends SDK {
    constructor(...args: ConstructorParameters<typeof SDK>) {
      super(...args);
      this.identity.verificationSessions.retrieve = stripe.retrieve;
    }
  } };
});
vi.mock("../bot", () => ({ onApplicationSubmitted: vi.fn(), onMemberApproved: vi.fn() }));

const application = randomUUID(), scope = randomUUID();
const id = (firstName: string, lastName: string, birthDate = "1990-04-05"): IdIdentity => ({ firstName, lastName, birthDate });

beforeEach(() => {
  for (const [name, value] of Object.entries({
    IDENTITY_CODE_KEY: "ab".repeat(32), APP_ENV: "staging", VERCEL_ENV: "preview",
    DIDIT_SANDBOX_API_KEY: "sk_test_synthetic", DIDIT_SANDBOX_WEBHOOK_SECRET: "synthetic", DIDIT_SANDBOX_WORKFLOW_ID: randomUUID(),
    DIDIT_SANDBOX_APPLICATION_ID: application, DIDIT_SANDBOX_USER_IDS: "*",
    STRIPE_IDENTITY_SANDBOX_KEY: "rk_test_synthetic", STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET: "whsec_synthetic",
    STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET: "synthetic-reference-secret-over-32-characters", STRIPE_IDENTITY_SANDBOX_SCOPE: scope,
    STRIPE_IDENTITY_SANDBOX_USER_IDS: "*",
  })) vi.stubEnv(name, value);
});

describe("identity codes", () => {
  it.each([
    [id("Zoë", "Müller"), id("ZOE", "MUELLER")],
    [id("Zoë", "Müller"), id("Zoe", "Muller")],
    [id("Anna Maria", "Groß-Weiß"), id("Anna", "Gross Weiss")],
    [id("Søren", "Åberg"), id("SOEREN", "AABERG")],
    [id("José", "O’Neill"), id("Jose", "ONEILL")],
  ])("gives %o and %o the same code", (a, b) => {
    expect(identityCode(a)).toEqual(identityCode(b));
    expect(identityCode(a)).not.toBeNull();
  });

  it("differs by name, birth date and key, and never contains the name", () => {
    const code = identityCode(id("Anna", "Schmidt"))!;
    expect(identityCode(id("Anne", "Schmidt"))!.personCode).not.toBe(code.personCode);
    expect(identityCode(id("Anna", "Schmidt", "1990-04-06"))!.lastNameCode).not.toBe(code.lastNameCode);
    expect(JSON.stringify(code)).not.toMatch(/anna|schmidt|1990/i);
    vi.stubEnv("IDENTITY_CODE_KEY", "cd".repeat(32));
    expect(identityCode(id("Anna", "Schmidt"))!.personCode).not.toBe(code.personCode);
  });

  it("makes no code without a name or a real birth date, and fails loudly without a proper key", () => {
    for (const date of ["", "1990-02-30", "05.04.1990", "1890-01-01", "2999-01-01"]) expect(identityCode(id("Anna", "Schmidt", date))).toBeNull();
    expect(identityCode(id("", " "))).toBeNull();
    expect(identityCode(id("Anna", ""))).toMatchObject({ lastNameCode: null });
    for (const key of ["", "too-short"]) {
      vi.stubEnv("IDENTITY_CODE_KEY", key);
      expect(() => identityCode(id("Anna", "Schmidt"))).toThrow("IDENTITY_CODE_KEY");
    }
  });
});

describe.skipIf(!hasTestDatabase)("recognising a removed member by their ID", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const removed = "itest_code_removed", applicant = "itest_code_applicant";
  let decision: unknown;

  const code = async (user = applicant) => (await sql`SELECT person_code FROM identity_codes WHERE user_id = ${user}`)[0]?.person_code;
  const matches = async () => (await removedMatches([applicant])).get(applicant)?.map(found => found.match);
  const attempt = async (provider: string, sessionRef: string, app: string, status = "pending") => {
    await sql`INSERT INTO identity_provider_attempts (user_id, provider, session_ref, provider_application_id, status, expires_at)
      VALUES (${applicant}, ${provider}, ${sessionRef}, ${app}, ${status}, now() + interval '1 hour')`;
  };
  const didit = (session_id: string, check: object, status = "Approved") => ({ session_id, session_kind: "user", status,
    id_verifications: [{ status: "Approved", first_name: "Zoë", last_name: "Müller", date_of_birth: "1990-04-05", ...check }] });
  const pass = (sessionRef: string) => recordIdentityProviderEvent({ provider: "didit-sandbox", applicationId: application, sessionRef,
    eventRef: randomUUID(), status: "verified", observedAt: new Date() });

  beforeEach(async () => {
    await cleanup(sql);
    await createUser(sql, removed);
    await createUser(sql, applicant, { idCheckStatus: "none" });
    await sql`UPDATE users SET member_status = 'pending', community_activation_required = true, community_entry_source = 'invitation',
      account_email = 'code@test.invalid', account_email_verified_at = now() WHERE id = ${applicant}`;
    await saveIdentityCode(removed, id("Zoe", "Mueller"));
    await sql`UPDATE users SET is_banned = true WHERE id = ${removed}`;
    await sql`INSERT INTO membership_billing_events (key, user_id, kind, details) VALUES ('member-removed:itest_code', ${removed}, 'member-removed', '{"cents":0,"reason":"Spam"}')`;
    decision = null;
    vi.stubGlobal("fetch", vi.fn(async () => decision ? Response.json(decision) : new Response(null, { status: 503 })));
  });
  afterAll(async () => { await cleanup(sql); await sql.end(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("notes the match when a check passes at Didit, and stores nothing readable", async () => {
    const session = randomUUID();
    await attempt("didit-sandbox", session, application);
    decision = didit(session, {});
    expect(await pass(session)).toBe("applied");
    expect(await matches()).toEqual(["id"]);
    expect(JSON.stringify(await sql`SELECT * FROM identity_codes`)).not.toMatch(/zoe|zoë|mueller|müller|1990/i);
    expect((await sql`SELECT is_banned FROM users WHERE id = ${applicant}`)[0].is_banned).toBe(false);
  });

  it("gives a weaker note when only one name fits the birth date, and none for a namesake born another day", async () => {
    await saveIdentityCode(applicant, id("Zoe", "Schmidt"));
    expect(await matches()).toEqual(["birth-date"]);
    await saveIdentityCode(applicant, id("Zoe", "Mueller", "1991-04-05"));
    expect(await matches()).toBeUndefined();
  });

  it("compares only with people who are removed now", async () => {
    await saveIdentityCode(applicant, id("Zoe", "Mueller"));
    await sql`UPDATE users SET is_banned = false WHERE id = ${removed}`;
    expect(await matches()).toBeUndefined();
  });

  it("lets a check pass when Didit can't be read, and tries again daily until the documents go", async () => {
    const session = randomUUID();
    await attempt("didit-sandbox", session, application);
    expect(await pass(session)).toBe("applied");
    expect((await sql`SELECT id_check_status FROM users WHERE id = ${applicant}`)[0].id_check_status).toBe("verified");
    expect(await code()).toBeUndefined();
    decision = didit(session, {}, "Declined");
    expect(await captureMissingIdentityCodes()).toBe(0);
    decision = didit(session, {});
    expect(await captureMissingIdentityCodes()).toBe(1);
    expect(await matches()).toEqual(["id"]);
    await sql`DELETE FROM identity_codes WHERE user_id = ${applicant}`;
    await sql`UPDATE identity_provider_attempts SET evidence_cleanup_queued_at = now() WHERE user_id = ${applicant}`;
    expect(await captureMissingIdentityCodes()).toBe(0);
  });

  it("reads Stripe's name and birth date, and copes with a key that may not", async () => {
    await attempt("stripe-sandbox", "vs_Code1", scope, "verified");
    stripe.retrieve.mockRejectedValueOnce(new Error("permission"));
    expect(await captureIdentityCode(applicant)).toBe(false);
    stripe.retrieve.mockResolvedValue({ id: "vs_Code1", livemode: false, type: "document", status: "verified",
      verified_outputs: { first_name: "ZOE", last_name: "MULLER", dob: { day: 5, month: 4, year: 1990 } } });
    expect(await captureIdentityCode(applicant)).toBe(true);
    expect(stripe.retrieve).toHaveBeenLastCalledWith("vs_Code1", { expand: ["verified_outputs.dob"] });
    expect(await matches()).toEqual(["id"]);
  });

  it("lets a check pass when the key is missing, asks for no name and has the daily job report it", async () => {
    vi.stubEnv("IDENTITY_CODE_KEY", "");
    const session = randomUUID();
    await attempt("didit-sandbox", session, application);
    decision = didit(session, {});
    expect(await pass(session)).toBe("applied");
    await expect(captureMissingIdentityCodes()).rejects.toThrow("IDENTITY_CODE_KEY");
    expect(fetch).not.toHaveBeenCalled();
    expect(await code()).toBeUndefined();
  });

  it("takes a typed name only while the ID waits for the team, and forgets the code with the account", async () => {
    expect(await saveReviewedIdentity(applicant, id("Zoë", "Müller"))).toBe(false);
    await sql`UPDATE users SET id_check_status = 'submitted', id_doc_key = 'a', id_selfie_key = 'b', id_submitted_at = now() WHERE id = ${applicant}`;
    expect(await saveReviewedIdentity(applicant, id("Zoë", "Müller"))).toBe(true);
    expect(await matches()).toEqual(["id"]);
    await sql`DELETE FROM users WHERE id = ${applicant}`;
    expect(await code()).toBeUndefined();
  });
});
