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
  it.each(["/", "/about", "/profile", "/explore", "/join", "/safe-home-sharing"])(
    "keeps %s in English while preserving other parameters",
    (path) => {
      expect(navigate(`${path}?lang=de&next=%2F`, "de").headers.get("location")).toBe(`${origin}${path}?next=%2F`);
      expect(navigate(path, "de").headers.get("location")).toBeNull();
    },
  );

  it.each(["/privacy", "/terms", "/impressum", "/house-rules", "/verify", "/join/activate", "/membership", "/membership/withdraw"])(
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
