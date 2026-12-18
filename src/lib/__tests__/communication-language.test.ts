import { describe, expect, it } from "vitest";
import { communityLanguage, isContractualEmail } from "../transactional-email/language";
import { emailCatalogue, renderDeliveryEmail, type EmailScenario } from "../transactional-email/render";
import { publishingEmailPayload } from "../transactional-email/publishing";
import { englishCommunityMessage } from "../telegram-direct";
import { membershipContractEmail } from "../membership-contract-email";
import { MEMBERSHIP_TERMS_VERSION } from "../membership-contract";
import { membershipTermsAnnual } from "../membership-terms-monthly";

describe("automated communication languages", () => {
  it("keeps all routine catalogue messages English and retains the German source templates", () => {
    for (const [scenario, variants] of Object.entries(emailCatalogue)) {
      expect(variants.de.subject).toBeTruthy();
      if (isContractualEmail(scenario as EmailScenario)) continue;
      const mail = renderDeliveryEmail({ scenario: scenario as EmailScenario, locale: communityLanguage }, "English fixture text");
      expect(mail.subject).toBe(variants.en.subject);
      expect(mail.html).not.toContain('lang="de"');
      expect(mail.text).not.toContain("\nDeutsch\n");
    }
  });

  it("combines contractual variants in one email, English first, with both sets of facts", () => {
    for (const scenario of Object.keys(emailCatalogue) as EmailScenario[]) {
      if (!isContractualEmail(scenario)) continue;
      const mail = renderDeliveryEmail({ scenario, locale: "de",
        delivery: { en: { text: "Payment and contract facts in English" }, de: { text: "Angaben zum Vertrag und zur Zahlung" } },
      }, "Original archived confirmation");
      expect(mail.subject).toBe(emailCatalogue[scenario].en.subject);
      expect(mail.text).toBe("Payment and contract facts in English\n\nDeutsch\n\nAngaben zum Vertrag und zur Zahlung");
      expect(mail.html).toContain('<html lang="en">');
      expect(mail.html).toContain('<tr lang="de">');
      expect(mail.html.indexOf("Payment and contract facts in English")).toBeLessThan(mail.html.indexOf("Angaben zum Vertrag und zur Zahlung"));
      expect(mail.html.match(/<html/g)).toHaveLength(1);
    }
  });

  it("retains the original contract language and wording for downloads, separate from the email editions", () => {
    const terms = membershipTermsAnnual.de.map(([heading, paragraph]) => `${heading}\n${paragraph}`).join("\n\n");
    const details = { locale: "de" as const, reference: "sub_demo_only", version: MEMBERSHIP_TERMS_VERSION, terms,
      amountCents: 4700, interval: "year" as const, startsAt: new Date("2026-12-18"), renewsAt: new Date("2027-12-18") };
    const contract = membershipContractEmail(details);
    expect(contract.text).toContain(terms);
    expect(contract.text).not.toContain("Confirmation of your membership");
    expect(contract.design.locale).toBe("de");
    const email = renderDeliveryEmail(contract.design, contract.text);
    expect(email.text).toContain("Confirmation of your membership");
    expect(email.text).toContain(terms);

    const historical = membershipContractEmail({ ...details, version: "historic-fixture", terms: "Ursprüngliche historische Vertragsfassung." });
    expect(historical.design).not.toHaveProperty("delivery");
    const historicEmail = renderDeliveryEmail(historical.design, historical.text);
    expect(historicEmail.text).toContain("Ursprüngliche historische Vertragsfassung.");
    expect(historicEmail.text).not.toContain(membershipTermsAnnual.en[0][1]);
  });

  it("keeps publishing and Telegram copy natural without translating member-written content", () => {
    const title = "Mein Zuhause am See";
    const origin = (path: string) => "https://simbacasa.com" + path;
    const message = publishingEmailPayload("combinedOffer", { id: 8, title }, origin);
    expect(message.text).toContain(title);
    expect(message.design?.locale).toBe("en");
    expect(message.design?.delivery).toBeUndefined();
    const telegram = englishCommunityMessage(42, "combinedOffer", { id: 8, title });
    expect(telegram.text).toContain(title);
    expect(telegram.reply_markup.inline_keyboard[0][0].text).toBe("View my post");
    expect(telegram.reply_markup.inline_keyboard[0][0].url).not.toContain("lang=de");
  });
});
