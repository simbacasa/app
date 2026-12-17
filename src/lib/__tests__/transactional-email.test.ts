import { describe, expect, it, vi } from "vitest";
import { emailAlias, emailCatalogue, renderEmailTemplate, renderTransactionalEmail, type EmailDesign, type EmailScenario } from "../transactional-email/render";

describe("approved transactional email collection", () => {
  it("renders 40 unique bilingual templates with public HTTPS artwork and no embedded images", () => {
    const aliases = new Set<string>();
    for (const scenario of Object.keys(emailCatalogue) as EmailScenario[]) {
      for (const locale of ["en", "de"] as const) {
        const design = { scenario, locale };
        aliases.add(emailAlias(design));
        const template = renderEmailTemplate(design);
        expect(template).toContain(`<html lang="${locale}">`);
        expect(template).toContain('src="https://simbacasa.com/brand/email/wordmark.png"');
        expect(template).not.toContain("data:image");
        expect(template).not.toContain("PREVIEW-ONLY");
      }
    }
    expect(aliases.size).toBe(40);
  });

  it("merges all variants without leaking template fields and preserves the message in both MIME parts", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const actionUrl = "https://simbacasa.com/profile/membership";
      for (const scenario of Object.keys(emailCatalogue) as EmailScenario[]) {
        for (const locale of ["en", "de"] as const) {
          const message = locale === "de" ? "Vertragsreferenz: SC-42\nBetrag: 37,00 €" : "Contract reference: SC-42\nAmount: €37.00";
          const rendered = renderTransactionalEmail({ scenario, locale, actionUrl }, message);
          expect(rendered.html).not.toMatch(/{{[#/a-z]/);
          if (scenario === "verify-email" || scenario === "ready-to-join") {
            expect(rendered.html).toContain(actionUrl);
            expect(rendered.text).toContain(actionUrl);
          } else {
            expect(rendered.html).toContain("SC-42");
            expect(rendered.text).toBe(message);
          }
          const noAction = renderTransactionalEmail({ scenario, locale }, message);
          expect(noAction.html).not.toContain('href=""');
        }
      }
    } finally { vi.unstubAllEnvs(); }
  });

  it("keeps the original contract text and escapes untrusted records in HTML", () => {
    const text = 'Contract reference: SC-42\nName: <img src=x onerror=alert(1)>\n{{action_url}}';
    const result = renderTransactionalEmail({ scenario: "membership-contract", locale: "en" }, text);
    expect(result.text).toBe(text);
    expect(result.html).toContain("Contract reference: SC-42<br>Name: &lt;img");
    expect(result.html).toContain("{{action_url}}<br>");
    expect(result.html).not.toContain("<img src=x");
  });

  it.each(["en", "de"] as const)("places cancellation details before the goodbye lion and action (%s)", locale => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const details = locale === "de" ? "Vertragsende: 15. Januar 2028" : "Effective date: 15 January 2028";
      const result = renderTransactionalEmail({ scenario: "cancellation-confirmed", locale,
        actionUrl: "https://simbacasa.com/profile/membership" }, details);
      const record = result.html.indexOf(details);
      const lion = result.html.indexOf('class="lion"');
      const action = result.html.indexOf('href="https://simbacasa.com/profile/membership"');
      expect(record).toBeGreaterThan(-1);
      expect(lion).toBeGreaterThan(record);
      expect(action).toBeGreaterThan(lion);
      expect(result.text).toContain(details);
    } finally { vi.unstubAllEnvs(); }
  });

  it("accepts only same-origin actions and keeps verification links usable", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const known = "https://simbacasa.com/account-email/confirm?token=synthetic&lang=de";
      const design: EmailDesign = { scenario: "verify-email", locale: "de", actionUrl: known };
      expect(renderTransactionalEmail(design, known).html).toContain('href="https://simbacasa.com/account-email/confirm?token=synthetic&amp;lang=de"');
      expect(renderTransactionalEmail({ ...design, actionUrl: "https://lookalike.invalid/" }, known).html).not.toContain("lookalike");
    } finally { vi.unstubAllEnvs(); }
  });
});
