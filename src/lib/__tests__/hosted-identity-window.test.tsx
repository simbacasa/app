import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HostedIdentityWindow } from "@/components/hosted-identity-window";

vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/verify", useSearchParams: () => new URLSearchParams() }));

type Props = Parameters<typeof HostedIdentityWindow>[0];
type Attempt = NonNullable<Props["choices"]["attempt"]>;

const soon = new Date(Date.now() + 3_600_000);
const past = new Date(Date.now() - 1000);
const didit = "/api/id-check/didit-sandbox/start";
const stripe = "/api/id-check/stripe-sandbox/start";

function screen(attempt: Partial<Attempt>, props: Partial<Omit<Props, "choices">> & { choices?: Partial<Props["choices"]> } = {}) {
  const { choices, ...rest } = props;
  return renderToStaticMarkup(<HostedIdentityWindow german={false} unavailable={false} applicationHref="/join" {...rest}
    choices={{ attempt: { id: "one", provider: "didit-sandbox", status: "pending", failureReason: null, hostedStartKey: "first",
      expiresAt: soon, evidenceCleanupQueuedAt: null, evidenceCleanupCompletedAt: null, ...attempt } as Attempt,
    request: undefined, didit: true, stripe: false, canSwitch: true, limit: null, ...choices }} />);
}

describe("identity screen after an interruption", () => {
  it("asks for consent to the automated comparison before Didit", () => {
    const html = screen({}, { choices: { attempt: undefined, canSwitch: false } });
    expect(html).toMatch(new RegExp(`<form [^>]*action="${didit}"[^>]*>.*name="automatedMatching".*</form>`));
  });

  it("offers to continue when the person hasn't finished", () => {
    const html = screen({}, { waitingFor: "applicant" });
    expect(html).toContain("Pick up where you left off.");
    expect(html).toContain(didit);
    expect(html).toContain(">Continue<");
    expect(html).toContain("Having problems with this verification?");
    expect(html).not.toContain("checking your identity");
  });

  it("leaves only our own check once a limit is reached", () => {
    const none = { didit: false, stripe: false, canSwitch: false };
    const three = screen({ status: "inconclusive", failureReason: "retryable" }, { choices: { ...none, limit: "person" } });
    expect(three).toContain("Our team will take it from here.");
    // Not "we're preparing your next attempt", because there isn't one.
    const cleaning = screen({ provider: "stripe-sandbox", status: "inconclusive", failureReason: "retryable", evidenceCleanupQueuedAt: past },
      { choices: { ...none, limit: "person" } });
    expect(cleaning).toContain("Our team will take it from here.");
    const today = screen({}, { choices: { ...none, attempt: undefined, limit: "day" } });
    expect(today).toContain("Our team can check your ID today.");
    expect(screen({}, { german: true, choices: { ...none, attempt: undefined, limit: "day" } })).toContain("Heute prüft unser Team.");
    for (const html of [three, cleaning, today]) {
      expect(html).toContain("/api/id-check/manual-review");
      expect(html).not.toContain(didit);
      expect(html).not.toContain(stripe);
    }
  });

  it("asks nothing of the person while the provider is busy", () => {
    const html = screen({}, { waitingFor: "provider" });
    expect(html).toContain("You don’t need to do anything else right now.");
    expect(html).not.toContain(didit);
  });

  it("still offers a way on when the provider doesn't answer", () => {
    const html = screen({});
    expect(html).toContain("If not, you can carry on here.");
    expect(html).toContain(didit);
  });

  it("says a person at Didit is looking, until its documents are deleted", () => {
    const review = { status: "inconclusive", failureReason: "human-review" } as const;
    const html = screen(review);
    expect(html).toContain("We’ll take a closer look.");
    expect(html).not.toContain(didit);
    expect(html).toContain("Having problems with this verification?");
    expect(screen({ ...review, evidenceCleanupQueuedAt: past })).toContain(didit);
  });

  it("lets an expired Stripe check start again while its documents are being deleted", () => {
    const choices = { didit: false, stripe: true, canSwitch: false };
    for (const evidenceCleanupQueuedAt of [null, past]) {
      const html = screen({ provider: "stripe-sandbox", expiresAt: past, evidenceCleanupQueuedAt }, { choices });
      expect(html).toContain("Your verification session has expired.");
      expect(html).toContain(stripe);
      expect(html).toContain(">Try again<");
    }
    const mismatch = screen({ provider: "stripe-sandbox", status: "inconclusive", failureReason: "human-review",
      expiresAt: past, evidenceCleanupQueuedAt: past }, { choices });
    expect(mismatch).toContain("Let’s try that again.");
    expect(mismatch).toContain(stripe);
  });

  it("offers our own check from the first screen, so nobody has to agree to the automated comparison", () => {
    const manual = "/api/id-check/manual-review";
    const failed = { status: "inconclusive", failureReason: "retryable" } as const;
    const first = screen({}, { choices: { attempt: undefined } });
    expect(first).toContain(manual);
    expect(first).toContain("Don’t want an automated comparison?");
    expect(first.indexOf(didit)).toBeLessThan(first.indexOf(manual));
    expect(first).toContain("Recommended");
    expect(first).toContain("Usually done in a few minutes.");
    // Nothing is agreed to in advance.
    expect(first).not.toMatch(/<input[^>]*checked/);
    expect(screen({ status: "inconclusive", failureReason: "retryable" })).not.toContain("Recommended");
    // Two choices of their own. The Stripe link belongs to the automatic one.
    expect(first.indexOf("Having problems")).toBeLessThan(first.indexOf("Check by our team"));
    expect(first.indexOf("Check by our team")).toBeLessThan(first.indexOf(manual));
    expect(screen({}, { german: true, choices: { attempt: undefined } })).toContain("Du möchtest keinen automatischen Abgleich?");
    expect(screen({}, { waitingFor: "applicant" })).toContain(manual);
    // It would throw away a check that may already be finished.
    expect(screen({})).not.toContain(manual);
    expect(screen({}, { waitingFor: "provider" })).not.toContain(manual);
    const afterDidit = screen(failed);
    expect(afterDidit).toContain(manual);
    expect(afterDidit).toMatch(/<details[^>]* open/);
    const stripeChoices = { didit: false, stripe: true, canSwitch: false };
    const viaStripe = { provider: "stripe-sandbox", hostedStartKey: "first" } as const;
    const afterStripe = screen({ ...viaStripe, ...failed }, { choices: stripeChoices });
    expect(afterStripe).toContain(manual);
    expect(afterStripe).toContain("Still not working?");
    expect(screen({ ...viaStripe, ...failed, failureReason: "cancelled" }, { choices: stripeChoices })).toContain("Don’t want an automated comparison?");
    expect(screen({ ...viaStripe, ...failed, failureReason: "consent-declined" }, { choices: stripeChoices })).toContain(manual);
    expect(screen(failed, { choices: { didit: false, stripe: false, canSwitch: false } })).toContain(manual);
  });

  it("says so when the check couldn't be reopened", () => {
    const html = screen({}, { waitingFor: "applicant", unavailable: true });
    expect(html).toContain("Verification temporarily unavailable");
    expect(html).toContain(didit);
  });
});
