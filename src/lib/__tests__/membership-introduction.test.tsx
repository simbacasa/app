import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MembershipIntroduction } from "@/components/membership-introduction";

vi.mock("@/components/contact-us", () => ({ ContactUs: () => null }));
vi.mock("@/components/v6/history-back", () => ({ HistoryBack: () => null }));

type Props = Parameters<typeof MembershipIntroduction>[0];
const page = (props: Partial<Props> = {}) => renderToStaticMarkup(<MembershipIntroduction signedIn={false} needsInvitation action={null}
  freePosting={null} taxNote="All amounts include applicable VAT." details={null} {...props} />);

describe("the membership page before joining", () => {
  it("puts the joining contribution before the yearly membership and sells nothing", () => {
    const html = page();
    expect(html.indexOf("€5")).toBeGreaterThan(-1);
    expect(html.indexOf("€5")).toBeLessThan(html.indexOf("€20"));
    expect(html).toContain("nothing at all");
    expect(html).toContain("Once you&#x27;ve joined, you won&#x27;t have to pay to join again.");
    expect(html).toContain("Ask them to invite you");
    expect(html).not.toMatch(/<(button|input|form)/);
  });

  it("names both ways in, like the door on the homepage", () => {
    expect(page()).toMatch(/Already in our Telegram group\?.*href="\/sign-in"[^>]*>Sign in with Telegram/);
    expect(page({ signedIn: true })).not.toContain("Sign in with Telegram");
  });

  it("shows an applicant their next step instead of the invitation hint", () => {
    const html = page({ signedIn: true, needsInvitation: false, action: { message: "Waiting.", label: "View application status", href: "/join" } });
    expect(html).toContain("View application status");
    expect(html).not.toContain("Ask them to invite you");
    expect(html).not.toContain("Already a member?");
  });

  it("leads an approved person to their own joining contribution", () => {
    const html = page({ signedIn: true, needsInvitation: false, action: { message: "Approved.", label: "Activate your account", href: "/join/activate" } });
    expect(html).toMatch(/href="\/join\/activate"[^>]*>Choose your contribution/);
  });
});
