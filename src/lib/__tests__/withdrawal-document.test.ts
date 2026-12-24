import { beforeEach, describe, expect, it, vi } from "vitest";

const { where, requireUser } = vi.hoisted(() => ({ where: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/db", () => ({ getDb: () => ({ select: () => ({ from: () => ({ where }) }) }) }));
vi.mock("@/lib/session", () => ({ requireUser, authErrorResponse: () => null }));

import { GET } from "@/app/api/membership/declarations/[id]/route";

const id = "0123456789abcdef01234567";
const request = new Request(`http://localhost/api/membership/declarations/${id}`);
const params = Promise.resolve({ id });

describe("historical member withdrawal PDF", () => {
  beforeEach(() => {
    where.mockReset();
    requireUser.mockResolvedValue({ id: "fixture-member" });
  });

  it("uses the retained amount and links to the withdrawal information", async () => {
    where.mockResolvedValueOnce([{
      id, kind: "withdraw", locale: "en", name: "Synthetic Member", email: "fixture@example.com",
      contractRef: "sub_original", submittedAt: new Date("2026-12-24T13:25:00Z"),
      effectiveAt: new Date("2026-12-24T13:32:00Z"),
    }]).mockResolvedValueOnce([{ cents: 2000 }]);
    const response = await GET(request, { params });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("simbacasa-withdrawal-declaration.pdf");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const pdf = Buffer.from(await response.arrayBuffer());
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.toString("latin1")).toContain("/withdrawal-information?lang=en");
  });

  it("scopes the lookup to the signed-in member and effective withdrawals", async () => {
    where.mockResolvedValueOnce([]);
    expect((await GET(request, { params })).status).toBe(404);
    const { PgDialect } = await import("drizzle-orm/pg-core");
    const query = new PgDialect().sqlToQuery(where.mock.calls[0][0]);
    expect(query.sql).toContain('"account_user_id"');
    expect(query.sql).toContain('"effective_at" is not null');
    expect(query.params).toEqual([id, "fixture-member", "withdraw"]);
    expect(where).toHaveBeenCalledTimes(1);
  });
});
