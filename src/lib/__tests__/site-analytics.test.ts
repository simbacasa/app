import { describe, expect, it, vi } from "vitest";
import { eligiblePage, productionAnalyticsId } from "../site-analytics";

describe("analytics route and deployment boundaries", () => {
  it("uses only the static page and title, regardless of query content", () => {
    expect(eligiblePage("/about", new URLSearchParams("email=hidden&token=secret"))).toEqual({ path: "/about", title: "About" });
  });

  it.each(["/profile", "/listing/member-id", "/requests/id", "/join/id", "/verify", "/account-email/confirm", "/admin", "/sign-in", "/membership/withdraw"])("excludes %s", path => {
    expect(eligiblePage(path, new URLSearchParams())).toBeNull();
  });

  it("counts the page that holds the legal texts", () => {
    expect(eligiblePage("/legal", new URLSearchParams("section=privacy&lang=de"))).toEqual({ path: "/legal", title: "Legal information" });
  });

  it("excludes checkout redirects", () => {
    expect(eligiblePage("/membership", new URLSearchParams("session_id=private"))).toBeNull();
  });

  it("requires a canonical production deployment", () => {
    try {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
      vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-ZF7Z937XZQ");
      expect(productionAnalyticsId("simbacasa.com")).toBeNull();
      vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
      expect(productionAnalyticsId("www.simbacasa.com")).toBeNull();
      expect(productionAnalyticsId("simbacasa.com")).toBe("G-ZF7Z937XZQ");
    } finally { vi.unstubAllEnvs(); }
  });
});
