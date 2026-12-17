import { legalLanguage } from "@/lib/legal-language";
import { LegalPage } from "@/components/legal-document";
import { termsDocuments } from "@/lib/legal-documents";
import { membershipTermsV04 } from "@/lib/membership-terms-v04";

export const metadata = { title: "Terms and Conditions · SimbaCasa" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = legalLanguage((await searchParams).lang);
  return (
    <LegalPage locale={locale} en={termsDocuments.en} de={termsDocuments.de}>
      {locale === "en" ? <section id="annual-membership" lang="en" className="mt-10 scroll-mt-6 space-y-3">
        <h2 className="font-medium">Previous terms for annual memberships</h2>
        {membershipTermsV04.en.map(([heading, paragraph]) =>
          <section key={heading}><h3 className="font-medium">{heading}</h3><p className="mt-1 text-ink-soft">{paragraph}</p></section>)}
      </section> : <section id="jahresmitgliedschaft" lang="de" className="mt-10 scroll-mt-6 space-y-3">
        <h2 className="font-medium">Bisherige Bedingungen für Jahresmitgliedschaften</h2>
        {membershipTermsV04.de.map(([heading, paragraph]) =>
          <section key={heading}><h3 className="font-medium">{heading}</h3><p className="mt-1 text-ink-soft">{paragraph}</p></section>)}
      </section>}
    </LegalPage>
  );
}
