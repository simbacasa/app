/** The house guide through its real routes: who can read it, when it closes, and who hears about it. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { todayInBerlin } from "@/lib/dates";
import { randomUUID } from "node:crypto";

let currentUserId = "";
let background: Promise<unknown>[] = [];
vi.mock("next/server", () => ({ after: (run: () => unknown) => { background.push(Promise.resolve().then(run)); } }));
vi.mock("@/lib/session", async original => {
  const user = async () => {
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const [row] = await getDb().select().from(users).where(eq(users.id, currentUserId));
    return row;
  };
  return { ...await original<typeof import("@/lib/session")>(), requireApprovedMember: user };
});

describe.skipIf(!hasTestDatabase)("house guide (database, fake Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const today = todayInBerlin();
  const [host, guest, other] = ["itest_guide_host", "itest_guide_guest", "itest_guide_other"];
  const notes = [{ kind: "heating", title: "Heating", text: "Turn the knob until it clicks." }, { kind: "own", title: "", text: "Miso <3 tuna" }];
  let tg: ReturnType<typeof fakeTelegram>;
  let listing: number;
  let arrangement: string;

  async function call(kind: "listings" | "experiences", method: "GET" | "PUT" | "PATCH" | "POST", who: string, body?: unknown) {
    currentUserId = who;
    const route = (kind === "listings" ? await import("@/app/api/listings/[id]/guide/route") : await import("@/app/api/experiences/[id]/guide/route")) as
      unknown as Record<string, (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>>;
    const response = await route[method](new Request("http://localhost/api", { method, body: body === undefined ? undefined : JSON.stringify(body) }),
      { params: Promise.resolve({ id: kind === "listings" ? String(listing) : arrangement }) });
    while (background.length) await Promise.all(background.splice(0));
    return response.status;
  }
  const save = (list: unknown, who = host) => call("listings", "PUT", who, { notes: list });
  const share = (open = true, who = host) => call("experiences", "PATCH", who, { open });
  const read = (who = guest) => call("experiences", "GET", who);
  const leave = (text: string, who = guest) => call("experiences", "POST", who, { text });
  const messagesTo = (id: number) => tg.sends().filter(sent => sent.params.chat_id === id).map(sent => String(sent.params.text));
  const stay = async (from: number, to: number | null) => {
    arrangement = randomUUID();
    await sql`INSERT INTO stays (listing_id, listing_title, host_id, guest_id, starts_on, ends_on, arrangement_id, created_at)
      VALUES (${listing}, 'Test room', ${host}, ${guest}, ${today + from}, ${to === null ? null : today + to}, ${arrangement}, ${Date.now()})`;
  };

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, host, { telegramId: 882001 });
    await createUser(sql, guest, { telegramId: 882002 });
    await createUser(sql, other, { telegramId: 882003 });
    listing = await createListing(sql, host, "published");
    await stay(-2, 0);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("is written by the host only, and is gone without notes", async () => {
    expect(await save(notes, other)).toBe(404);
    expect(await save([{ kind: "heating", title: "", text: " " }])).toBe(400);
    expect(await call("listings", "GET", host)).toBe(404);
    expect(await save(notes)).toBe(204);
    expect(await call("listings", "GET", host)).toBe(200);
    expect(await call("listings", "GET", guest)).toBe(404);
    expect(await save([])).toBe(204);
    expect(await sql`SELECT 1 FROM house_guides WHERE listing_id=${listing}`).toHaveLength(0);
  });

  it("opens for this guest alone, tells them once and closes again", async () => {
    expect(await share()).toBe(409);
    await save(notes);
    expect(await read()).toBe(404);
    expect(await share(true, guest)).toBe(404);
    expect(await share()).toBe(204);
    expect(await read()).toBe(200);
    expect(await read(other)).toBe(404);
    expect(await share(false)).toBe(204);
    expect(await read()).toBe(404);
    expect(await share()).toBe(204);
    expect(await read()).toBe(200);
    expect(messagesTo(882002).filter(text => text.includes("house guide"))).toHaveLength(1);
  });

  it("closes after the last day, and when the stay is cancelled or denied", async () => {
    await save(notes);
    await share();
    expect(await read()).toBe(200);
    await sql`UPDATE stays SET ends_on=${today - 1} WHERE arrangement_id=${arrangement}`;
    expect(await read()).toBe(404);
    expect(await share()).toBe(409);
    await sql`UPDATE stays SET ends_on=NULL WHERE arrangement_id=${arrangement}`;
    expect(await read()).toBe(200);
    await sql`UPDATE stays SET cancelled_at=now() WHERE arrangement_id=${arrangement}`;
    expect(await read()).toBe(404);
  });

  it("closes while the team hides the home", async () => {
    await save(notes);
    await share();
    await sql`UPDATE listings SET status='hidden' WHERE id=${listing}`;
    expect(await read()).toBe(404);
  });

  it("lets the guest leave a note once the stay has started, and take it back", async () => {
    await save(notes);
    await share();
    expect(await leave("Thank you <3", other)).toBe(404);
    expect(await leave("Thank you <3")).toBe(204);
    expect(await leave("Thank you both")).toBe(204);
    const told = messagesTo(882001).filter(text => text.includes("few words"));
    expect(told).toHaveLength(1);
    expect(told[0]).toContain("Thank you &lt;3");
    expect(await leave("")).toBe(204);
    expect((await sql`SELECT guest_note FROM house_guide_shares WHERE arrangement_id=${arrangement}`)[0].guest_note).toBeNull();
    await stay(5, 9);
    await share();
    expect(await leave("Too early")).toBe(404);
  });
});
