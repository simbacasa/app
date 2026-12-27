import { describe, expect, it } from "vitest";
import { emailPurpose } from "../transactional-email/language";
import { cleanEmailSubject } from "../transactional-email/branding";
import { emailCatalogue, renderDeliveryEmail, type EmailScenario } from "../transactional-email/render";
import { publishingEmailPayload } from "../transactional-email/publishing";
import { englishCommunityMessage } from "../telegram-direct";
import { membershipContractEmail } from "../membership-contract-email";
import { MEMBERSHIP_TERMS_VERSION } from "../membership-contract";
import { membershipTermsAnnual } from "../membership-terms-monthly";

describe("automated communication languages", () => {
  it("uses only the English edition for all launch scenarios with an English delivery", () => {
    const scenarios = Object.keys(emailCatalogue) as EmailScenario[];
    expect(Object.keys(emailPurpose).sort()).toEqual([...scenarios].sort());
    for (const scenario of scenarios) {
      const mail = renderDeliveryEmail({ scenario, locale: "en", delivery: {
        en: { text: "English edition" }, de: { text: "DE_ONLY_MARKER" },
      } }, "English original");
      expect(mail.subject).toBe(cleanEmailSubject(emailCatalogue[scenario].en.subject));
      expect(mail.html).toContain('<html lang="en">');
      expect(mail.html).not.toContain('<tr lang="de">');
      expect(mail.html).not.toContain("DE_ONLY_MARKER");
      expect(mail.text).not.toContain("DE_ONLY_MARKER");
    }
  });

  it("uses saved English variants and holds German-only historical community mail for review", () => {
    const email = renderDeliveryEmail({ scenario: "posts-grace", locale: "de",
      delivery: { en: { text: "Your posts stay visible until 18 January." }, de: { text: "Deine Beiträge bleiben sichtbar." } },
    }, "Deine Beiträge bleiben sichtbar.");
    expect(email.text).toContain("18 January");
    expect(email.html).toContain('<html lang="en">');
    expect(email.html).not.toContain("Deine Beiträge");
    expect(() => renderDeliveryEmail({ scenario: "posts-grace", locale: "de" }, "Deine Beiträge bleiben sichtbar."))
      .toThrow("requires an English version");
  });

  it("uses the complete English declaration when one was saved alongside the German record", () => {
    const record = "Vorgang: WD-42";
    const email = renderDeliveryEmail({ scenario: "withdrawal-received", locale: "de", delivery: {
      en: { text: "Reference: WD-42" }, de: { text: record },
    } }, record);
    expect(email.text).toMatch(/^Reference: WD-42\n\nSpace Time Studios UG .*director/);
    expect(email.html).toContain('<html lang="en">');
    expect(email.html).not.toContain(record);
  });

  it("keeps historical German-only declarations intact without a placeholder", () => {
    const email = renderDeliveryEmail({ scenario: "withdrawal-received", locale: "de" }, "Vorgang: WD-42");
    expect(email.text).toMatch(/^Vorgang: WD-42\n\nSpace Time Studios UG .*Geschäftsführer/);
    expect(email.html).toContain('<html lang="de">');
    expect(email.html).not.toContain("English section");
  });

  it("retains the original contract language and wording for downloads, separate from the email editions", () => {
    const terms = membershipTermsAnnual().de.map(([heading, paragraph]) => `${heading}\n${paragraph}`).join("\n\n");
    const details = { locale: "de" as const, reference: "sub_demo_only", version: MEMBERSHIP_TERMS_VERSION, terms,
      amountCents: 4700, interval: "year" as const, startsAt: new Date("2026-12-18"), renewsAt: new Date("2027-12-18") };
    const contract = membershipContractEmail(details);
    expect(contract.text).toContain(terms);
    expect(contract.text).not.toContain("Confirmation of your membership");
    expect(contract.design.locale).toBe("de");
    expect(contract.text).toContain(`Bedingungen: SimbaCasa-Mitgliedschaftsbedingungen (${MEMBERSHIP_TERMS_VERSION})`);
    expect(membershipContractEmail({ ...details, locale: "en" }).text).toContain(`Terms: SimbaCasa Membership Terms (${MEMBERSHIP_TERMS_VERSION})`);
    const email = renderDeliveryEmail(contract.design, contract.text);
    expect(email.text).not.toContain("Confirmation of your membership");
    expect(email.html).toContain('<html lang="de">');
    expect(email.html.match(/sub_demo_only/g)).toHaveLength(1);
    expect(email.html.match(/\/membership\/cancel/g)).toHaveLength(1);
    expect(email.html.match(/\/membership\/withdraw/g)).toHaveLength(1);
    expect(email.text).toContain("/membership/withdraw?lang=de");
    const { contractTerms, ...legacyDesign } = contract.design;
    expect(contractTerms).toBe(terms);
    expect(renderDeliveryEmail(legacyDesign, contract.text).html).toBe(email.html);
    expect(email.text).toContain(terms);

    const historical = membershipContractEmail({ ...details, version: "historic-fixture", terms: "Ursprüngliche historische Vertragsfassung." });
    expect(historical.design).not.toHaveProperty("delivery");
    const historicEmail = renderDeliveryEmail({ ...historical.design,
      delivery: { en: { text: "Newer English translation" }, de: { text: "Neuere deutsche Vertragsfassung" } },
    }, historical.text);
    expect(historicEmail.text).toContain("Ursprüngliche historische Vertragsfassung.");
    expect(historicEmail.text).not.toContain("Newer English translation");
    expect(historicEmail.text).not.toContain("Neuere deutsche Vertragsfassung");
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
