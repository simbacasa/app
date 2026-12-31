import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PracticeIdNote } from "@/components/practice-id-note";

const members = vi.hoisted(() => ({ telegram: true, local: false }));
vi.mock("@/db", () => ({ getDb: () => ({ select: () => ({ from: () => ({ where: async () => [{ id: "u_cleo" }] }) }) }) }));
vi.mock("@/lib/env", async original => ({ ...await original<typeof import("@/lib/env")>(),
  isLocalPreviewWithoutDatabase: () => false, isTelegramConfigured: () => members.telegram }));
vi.mock("@/lib/dev-sign-in", () => ({ isLocalDemoSignInEnabled: () => members.local,
  getDevTestMembers: () => [{ id: "u_cleo", label: "Cleo", note: "Approved member" }] }));
vi.mock("@/components/sign-in-form", () => ({ SignInForm: () => null }));

import { TelegramEntryForm } from "@/components/telegram-entry";

const offered = async (testAccounts?: boolean) =>
  (await TelegramEntryForm({ next: "/", errorReturn: "/sign-in", failed: false, testAccounts })).props.testMembers?.length ?? 0;

describe("a practice round on staging", () => {
  afterEach(() => { vi.unstubAllEnvs(); members.telegram = true; members.local = false; });

  it("asks testers not to use their real ID, on staging only", () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(renderToStaticMarkup(<PracticeIdNote de={false} />)).toBe("");
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(renderToStaticMarkup(<PracticeIdNote de={false} />)).toContain("Please don’t use your real ID.");
  });

  it("shows test accounts only when asked for, once Telegram works", async () => {
    expect(await offered()).toBe(0);
    expect(await offered(true)).toBe(1);
    members.telegram = false;
    expect(await offered()).toBe(1);
    members.telegram = true;
    members.local = true;
    expect(await offered()).toBe(1);
  });
});
