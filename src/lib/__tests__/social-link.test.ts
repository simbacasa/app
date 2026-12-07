import { describe, it, expect } from "vitest";
import { normaliseSocialLink, socialLabel } from "../social-link";

describe("profile social link", () => {
  it("accepts an Instagram @name or bare name", () => {
    expect(normaliseSocialLink("@anna.berlin")).toEqual({ url: "https://www.instagram.com/anna.berlin/" });
    expect(normaliseSocialLink("anna_b")).toEqual({ url: "https://www.instagram.com/anna_b/" });
  });

  it("accepts profile links on known networks, with or without https", () => {
    expect(normaliseSocialLink("instagram.com/anna")).toEqual({ url: "https://instagram.com/anna" });
    expect(normaliseSocialLink("http://www.linkedin.com/in/anna#top")).toEqual({ url: "https://www.linkedin.com/in/anna" });
    expect(normaliseSocialLink("https://bsky.app/profile/anna.bsky.social")).toMatchObject({ url: expect.stringContaining("bsky.app") });
  });

  it("empty clears it", () => {
    expect(normaliseSocialLink("  ")).toEqual({ url: null });
    expect(normaliseSocialLink(null)).toEqual({ url: null });
  });

  it("refuses other sites, look-alikes, bare domains and odd URLs", () => {
    for (const bad of ["https://evil.example/anna", "https://instagram.com.evil.example/x", "https://notinstagram.com/x",
      "https://instagram.com/", "javascript:alert(1)", "https://user:pw@instagram.com/x", "https://instagram.com:8443/x",
      "ftp://instagram.com/x", "anna.berlin"]) {
      expect(normaliseSocialLink(bad)).toHaveProperty("error");
    }
  });

  it("labels stored links and shows nothing for anything unexpected", () => {
    expect(socialLabel("https://www.instagram.com/anna/")).toBe("Instagram");
    expect(socialLabel("https://x.com/anna")).toBe("X");
    expect(socialLabel("http://instagram.com/anna")).toBeNull();
    expect(socialLabel("https://evil.example/anna")).toBeNull();
    expect(socialLabel(null)).toBeNull();
  });
});
