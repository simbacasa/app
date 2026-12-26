import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { joiningActivationReturnPath } from "../onboarding-return";
import { legalLanguageCookie } from "../legal-language";

const origin = "https://simbacasa.com";
function navigate(path: string, preferred?: "en" | "de") {
  return proxy(new NextRequest(origin + path, { headers: preferred ? { Cookie: `${legalLanguageCookie}=${preferred}` } : {} }));
}

describe("launch language routing", () => {
  it.each(["/", "/house-rules", "/profile", "/explore", "/safe-home-sharing"])(
    "keeps %s in English while preserving other parameters",
    (path) => {
      expect(navigate(`${path}?lang=de&next=%2F`, "de").headers.get("location")).toBe(`${origin}${path}?next=%2F`);
      expect(navigate(path, "de").headers.get("location")).toBeNull();
    },
  );

  it("allows the explicit About translation independently of the legal language", () => {
    expect(navigate("/about?lang=de", "en").headers.get("location")).toBeNull();
    expect(navigate("/about?lang=en", "de").headers.get("location")).toBeNull();
    expect(navigate("/join?lang=de&step=telegram", "en").headers.get("location")).toBe(`${origin}/join?step=telegram`);
    expect(navigate("/join", "de").headers.get("location")).toBeNull();
  });

  it.each(["impressum", "privacy", "terms"])("redirects the old %s route and preserves the language", (section) => {
    expect(navigate(`/${section}`).headers.get("location")).toBe(`${origin}/legal?section=${section}`);
    expect(navigate(`/${section}`, "de").headers.get("location")).toBe(`${origin}/legal?section=${section}&lang=de`);
    expect(navigate(`/${section}?lang=en`, "de").headers.get("location")).toBe(`${origin}/legal?lang=en&section=${section}`);
  });

  it("keeps anchors on consolidated legal navigation with a saved language", () => {
    expect(navigate("/legal", "de").headers.get("location")).toBeNull();
    expect(navigate("/legal?lang=en", "de").headers.get("location")).toBeNull();
  });

  it.each(["/verify", "/join/activate", "/membership", "/membership/withdraw"])(
    "keeps the legal language through %s",
    (path) => {
      expect(navigate(path).headers.get("location")).toBeNull();
      expect(navigate(path, "de").headers.get("location")).toBe(`${origin}${path}?lang=de`);
      expect(navigate(`${path}?lang=en`, "de").headers.get("location")).toBeNull();
    },
  );
});


it("resumes a joining return in its contractual language without redirecting outside SimbaCasa", () => {
  const returning = "/join/activate?status=return&lang=de&next=%2Fexplore";
  expect(joiningActivationReturnPath(returning)).toBe(returning);
  expect(joiningActivationReturnPath("/join/activate?lang=en&next=%2F%2Fexample.org")).toBe("/join/activate?lang=en");
  expect(joiningActivationReturnPath("//example.org/join/activate")).toBeNull();
  expect(joiningActivationReturnPath("/join/activate/other?lang=de")).toBeNull();
});
