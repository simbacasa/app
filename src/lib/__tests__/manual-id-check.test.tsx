import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ uploads: vi.fn(), choices: vi.fn(), user: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/session", () => ({ currentUser: mocks.user }));
vi.mock("@/lib/onboarding-progress", () => ({ accountEmailNeeded: () => false, canSubmitIdentity: () => true }));
vi.mock("@/lib/community-activation-policy", () => ({ communityActivationPending: () => false, eligibleForActivation: () => false }));
vi.mock("@/lib/identity-sandbox-routing", () => ({ identitySandboxTester: () => true, identitySandboxChoices: mocks.choices }));
vi.mock("@/lib/identity-provider", () => ({ settleVerifiedIdentity: async () => false }));
vi.mock("@/lib/identity-check-status", () => ({ refreshHostedIdentity: async () => null }));
vi.mock("@/lib/id-photo-storage", () => ({ ID_UPLOAD_UNAVAILABLE: "", idPhotoUploadsAvailable: mocks.uploads }));
vi.mock("@/components/id-check-form", () => ({ IdCheckForm: () => <p>ID upload</p> }));
vi.mock("@/components/hosted-identity-window", () => ({ HostedIdentityWindow: () => <p>Hosted check</p> }));
vi.mock("@/components/contact-us", () => ({ ContactUs: () => null }));
vi.mock("@/components/legal-language-selector", () => ({ LegalLanguageSelector: () => null }));

import VerifyPage from "@/app/verify/page";

const show = async () => renderToStaticMarkup(await VerifyPage({ searchParams: Promise.resolve({}) }));
const requested = { request: { manualRequestedAt: new Date() } };

describe("manual ID check", () => {
  beforeEach(() => {
    mocks.user.mockResolvedValue({ id: "u_anna", idCheckStatus: "none", memberStatus: "pending" });
    mocks.uploads.mockReturnValue(true);
    mocks.choices.mockResolvedValue(requested);
  });

  it("opens our own upload once someone asks for a manual check", async () => {
    expect(await show()).toContain("ID upload");
  });

  it("lets someone send new photos after an unsuccessful review", async () => {
    mocks.user.mockResolvedValue({ id: "u_anna", idCheckStatus: "rejected", memberStatus: "pending" });
    const page = await show();
    expect(page).toContain("ID upload");
    expect(page).toContain("Please try again");
  });

  it("keeps the hosted check for everyone else", async () => {
    mocks.choices.mockResolvedValue({ request: undefined });
    expect(await show()).toContain("Hosted check");
  });

  it("keeps the request screen when private storage is missing", async () => {
    mocks.uploads.mockReturnValue(false);
    expect(await show()).toContain("Hosted check");
  });
});
