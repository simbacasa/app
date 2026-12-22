import { describe, it, expect } from "vitest";
import { normaliseApplicationSocialLink, normaliseSocialLink, socialLabel } from "../social-link";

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

  it("rejects unsupported schemes, credentials and network homepages", () => {
    for (const bad of ["https://instagram.com/", "javascript:alert(1)", "https://user:pw@instagram.com/x", "https://instagram.com:8443/x",
      "ftp://instagram.com/x"]) {
      expect(normaliseSocialLink(bad)).toHaveProperty("error");
    }
  });

  it("labels stored links and shows nothing for anything unexpected", () => {
    expect(socialLabel("https://www.instagram.com/anna/")).toBe("Instagram");
    expect(socialLabel("https://x.com/anna")).toBe("X");
    expect(socialLabel("http://instagram.com/anna")).toBe("Instagram");
    expect(socialLabel("https://instagram.com.example/anna")).toBe("instagram.com.example");
    expect(normaliseSocialLink("https://anna.example.com")).toEqual({ url: "https://anna.example.com/" });
    expect(socialLabel(null)).toBeNull();
  });
});

describe("private application link", () => {
  it.each([
    ["  ", null],
    ["instagram.com/alex", "https://instagram.com/alex"],
    ["https://alex.example.com", "https://alex.example.com/"],
    ["http://alex.example.com/about", "http://alex.example.com/about"],
  ])("normalises %s", (input, url) => {
    expect(normaliseApplicationSocialLink(input)).toEqual({ url });
  });

  it.each(["banana", "@alex", "https://instagram.com/", "javascript:alert(1)",
    "ftp://alex.example.com", "https://user:pass@alex.example.com", "https://127.0.0.1",
    "https://example.com\\@evil.com", "https://alex.example.com/invalid link",
  ])("rejects %s", input => {
    expect(normaliseApplicationSocialLink(input)).toHaveProperty("error");
  });
});
