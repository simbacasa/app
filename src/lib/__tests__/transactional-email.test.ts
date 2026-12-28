import { emailArtwork } from "../transactional-email/artwork";
import { readFileSync } from "node:fs";
import { telegramCommunityCopy } from "../telegram-community-copy";
import { describe, expect, it, vi } from "vitest";
import { renderDeliveryEmail, emailAlias, emailCatalogue, renderEmailTemplate, renderTransactionalEmail, type EmailDesign, type EmailScenario } from "../transactional-email/render";

describe("approved transactional email collection", () => {
  it("renders 118 unique bilingual templates with public HTTPS artwork and no embedded images", () => {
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
    expect(aliases.size).toBe(118);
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
            expect(rendered.text).toContain(message);
          }
          const noAction = renderTransactionalEmail({ scenario, locale }, message);
          expect(noAction.html).not.toContain('href=""');
        }
      }
    } finally { vi.unstubAllEnvs(); }
  });

  it("explains the optional joining amount by email and keeps Telegram approval celebratory", () => {
    const actionUrl = "https://simbacasa.com/join/activate";
    const email = renderTransactionalEmail({ scenario: "ready-to-join", locale: "en", actionUrl }, "");
    expect(email.subject).toBe("Your application was approved!");
    expect(email.html).toContain("Activate my profile");
    expect(email.html).toContain("more, less or nothing at all");
    expect(email.text).toContain("€5");
    expect(email.text).toContain(actionUrl);
    expect(telegramCommunityCopy("readyToJoin", false)).toEqual({
      heading: "Good news! 🦁",
      body: "Your application has been approved. We're happy to have you with us!",
      button: "Activate my profile",
      path: "/join/activate",
    });
  });

  it("keeps subjects plain and the existing dark colours and action styles", () => {
    for (const scenario of Object.keys(emailCatalogue) as EmailScenario[]) {
      for (const locale of ["en", "de"] as const) {
        const result = renderTransactionalEmail({ scenario, locale }, "Example");
        const copy = emailCatalogue[scenario][locale];
        expect(result.subject).toBe(copy.subject);
        expect(result.subject).not.toMatch(/[—–]|\p{Extended_Pictographic}/u);
        expect([copy.heading, copy.intro, copy.action, copy.preheader].join("\n")).not.toMatch(/[—–]/u);
        expect(result.html).toContain("prefers-color-scheme:dark");
        expect(result.html).toContain(".paper{background-color:#1C302E!important");
        expect(result.html).toContain(".body-copy{color:#F4F1E9!important}");
        expect(result.html).toContain(".action-cell{background-color:#A9C9BF!important");
      }
    }
  });

  it("uses category colours only for the corresponding post reactivation action", () => {
    expect(renderEmailTemplate({ scenario: "reactivated-combined-offer", locale: "en" }))
      .toContain('bgcolor="#B1CEDD"');
    expect(renderEmailTemplate({ scenario: "reactivated-combined-search", locale: "en" }))
      .toContain('bgcolor="#E7C3A8"');
    expect(renderEmailTemplate({ scenario: "verify-email", locale: "en" }))
      .toContain('bgcolor="#A9C9BF"');
  });

  it("uses the approved window style, shared artwork above the headline, without preview-only values", () => {
    for (const scenario of Object.keys(emailCatalogue) as EmailScenario[]) {
      for (const locale of ["en", "de"] as const) {
        const design = { scenario, locale };
        const copy = emailCatalogue[scenario][locale];
        const template = renderEmailTemplate(design);
        expect(template).toContain('class="window-bar"');
        expect(template).toContain(copy.window);
        expect(template).toContain('bgcolor="#FAF5E9"');
        expect(template).not.toContain('SC-DEMO');
        expect(template).not.toContain('aria-disabled="true"');
        const artwork = emailArtwork[scenario];
        if (artwork) {
          expect(template).toContain(`src="https://simbacasa.com/${artwork.path}"`);
          expect(template.indexOf('class="email-artwork"')).toBeLessThan(template.indexOf("<h1"));
          const png = readFileSync(`public/${artwork.path}`);
          expect(png.subarray(1, 4).toString()).toBe("PNG");
          expect(png.includes(Buffer.from("acTL"))).toBe(false);
        } else {
          expect(template).not.toContain('class="email-artwork"');
        }
      }
    }
  });

  it("can put every picture inside the email", async () => {
    const included = (await import("../../../next.config")).default.outputFileTracingIncludes!["/**"];
    for (const { path } of Object.values(emailArtwork)) {
      expect(readFileSync(`public/${path}`).length).toBeLessThanOrEqual(48 * 1024);
      expect(included).toContain(path.startsWith("brand/email/") ? "./public/brand/email/*.png" : `./public/${path}`);
    }
  });

  it("accepts independent CID sources with a public PNG fallback", () => {
    const design = { scenario: "verify-email", locale: "en" } as const;
    expect(renderDeliveryEmail(design, "Example", undefined, "cid:wordmark", "cid:illustration").html)
      .toContain('src="cid:illustration"');
    expect(renderDeliveryEmail(design, "Example", undefined, "cid:wordmark").html)
      .toContain('/brand/email/scene-email.png');
  });

  it("uses one action and keeps the full link in the plain-text verification email", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const url = "https://simbacasa.com/account-email/confirm?token=synthetic";
      const result = renderTransactionalEmail({ scenario: "verify-email", locale: "en", actionUrl: url }, "Example");
      expect(result.html.split(`href="${url}"`)).toHaveLength(2);
      expect(result.html).not.toContain(`>${url}<`);
      expect(result.text).toContain(url);
    } finally { vi.unstubAllEnvs(); }
  });

  it("keeps one copy of each reminder action and cancellation link in HTML", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const actionUrl = "https://simbacasa.com/profile/membership";
      const cancel = "https://simbacasa.com/membership/cancel?lang=en";
      const body = `Your renewal is on 1 January.\n\n${actionUrl}\nCancel: ${cancel}`;
      const result = renderTransactionalEmail({ scenario: "renewal-reminder-7", locale: "en", actionUrl }, body);
      expect(result.html.split(`href="${actionUrl}"`)).toHaveLength(2);
      expect(result.html.split('href="https://simbacasa.com/membership/cancel"')).toHaveLength(2);
      expect(result.html).not.toContain(`>${actionUrl}<`);
      expect(result.text.startsWith(`${body}\n\nSpace Time Studios UG`)).toBe(true);
    } finally { vi.unstubAllEnvs(); }
  });

  it("names the company in emails about the contract or money, and nowhere else", () => {
    for (const [scenario, named] of [["refund-confirmed", true], ["membership-removed", true], ["payment-failed", true],
      ["search-alert", false], ["stay-recorded", false], ["ready-to-join", false]] as const) {
      const { html, text } = renderTransactionalEmail({ scenario, locale: "en" }, "Example");
      expect(html.includes("HRB 293058 B")).toBe(named);
      expect(text.includes("HRB 293058 B")).toBe(named);
    }
  });

  it("keeps the original contract text and escapes untrusted records in HTML", () => {
    const text = 'Contract reference: SC-42\nName: <img src=x onerror=alert(1)>\nHistorical wording — retained.\n{{action_url}}';
    const result = renderTransactionalEmail({ scenario: "membership-contract", locale: "en" }, text);
    expect(result.text.startsWith(text)).toBe(true);
    expect(result.text).toContain("/membership/withdraw");
    expect(result.html).toContain("Contract reference: SC-42<br>Name: &lt;img");
    expect(result.html).toContain("{{action_url}}");
    expect(result.html).not.toContain("<img src=x");
  });

  it.each(["en", "de"] as const)("keeps cancellation details before the action with a small document icon (%s)", locale => {
    vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
    try {
      const details = locale === "de" ? "Vertragsende: 15. Januar 2028" : "Effective date: 15 January 2028";
      const result = renderTransactionalEmail({ scenario: "cancellation-confirmed", locale,
        actionUrl: "https://simbacasa.com/profile/membership" }, details);
      const record = result.html.indexOf(details);
      const artwork = result.html.indexOf('/icons/listing-information/document.png" width="40"');
      const action = result.html.indexOf('href="https://simbacasa.com/profile/membership"');
      expect(record).toBeGreaterThan(-1);
      expect(artwork).toBeGreaterThan(-1);
      expect(record).toBeGreaterThan(artwork);
      expect(action).toBeGreaterThan(record);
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


it("preserves the centred wordmark slot when Zoho embeds the image", () => {
  const design = { scenario: "verify-email", locale: "en" } as const;
  const getLogo = (src?: string) => renderDeliveryEmail(design, "", "https://staging.simbacasa.com/brand/email", src)
    .html.match(/<img class="logo"[^>]+>/)?.[0];
  const remoteLogo = getLogo();
  expect(remoteLogo).toContain('width="175" height="58" alt="SimbaCasa"');
  expect(remoteLogo).toContain("margin:0 auto");
  expect(getLogo("cid:simbacasa-wordmark"))
    .toBe(remoteLogo?.replace("https://staging.simbacasa.com/brand/email/wordmark.png", "cid:simbacasa-wordmark"));
});
