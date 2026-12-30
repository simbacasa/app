import { cookies } from "next/headers";
import { LegalDocumentContent, LegalDocumentFrame } from "@/components/legal-document";
import { LegalSectionPosition } from "@/components/legal-section-position";
import { legalLanguage, legalLanguageCookie } from "@/lib/legal-language";
import { legalNoticeDocuments, privacyDocuments, termsDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Legal · SimbaCasa" };

export default async function LegalPage({ searchParams }: {
  searchParams: Promise<{ lang?: string; section?: string }>;
}) {
  const { lang, section } = await searchParams;
  const locale = legalLanguage(lang ?? (await cookies()).get(legalLanguageCookie)?.value);
  const de = locale === "de";
  const documents = [
    ["impressum", legalNoticeDocuments],
    ["privacy", privacyDocuments],
    ["terms", termsDocuments()],
  ] as const;
  const fallback = documents.find(([id]) => id === section)?.[0];
  const aliases: Record<string, string> = {
    english: fallback ?? "impressum",
    deutsch: fallback ?? "impressum",
  };
  const sections = documents.map(([id, translations]) => {
    const doc = translations[locale];
    return {
      id,
      doc: {
        ...doc,
        sections: doc.sections.map((entry, index) => {
          const enId = translations.en.sections[index].id;
          const deId = translations.de.sections[index].id;
          const anchor = id === "impressum" ? "operator" : id === "terms" ? `terms-${enId}` : enId;
          if (!(enId in aliases) || id === fallback) aliases[enId] = anchor;
          if (!(deId in aliases) || id === fallback) aliases[deId] = anchor;
          return { ...entry, id: anchor };
        }),
      },
    };
  });

  return (
    <LegalDocumentFrame locale={locale} consolidated>
      <h1 className="sr-only">{de ? "Rechtliche Informationen" : "Legal information"}</h1>
      <nav aria-label={de ? "Rechtliche Informationen" : "Legal information"} className="legal-navigation mb-1 flex flex-wrap gap-x-4 gap-y-1">
        {sections.map(({ id, doc }) => <a key={id} href={`#${id}`} className="v6-link inline-flex min-h-11 items-center">{doc.title}</a>)}
      </nav>
      <nav aria-label={de ? "Vertragsaktionen" : "Contract actions"} className="mb-5 flex flex-wrap items-center gap-x-4">
        <a href={`/membership/cancel?lang=${locale}`} className="v6-link inline-flex min-h-11 items-center">
          {de ? "Verträge hier kündigen" : "Cancel Membership"}
        </a>
        <a href={`/membership/withdraw?lang=${locale}`} className="v6-link inline-flex min-h-11 items-center font-semibold">
          {de ? "Vertrag widerrufen" : "Withdraw from Contract"}
        </a>
      </nav>
      <div className="space-y-10">
        {sections.map(({ id, doc }) => (
          <section key={id} id={id} className="scroll-mt-14" aria-labelledby={`${id}-title`}>
            <LegalDocumentContent doc={doc} lang={locale} sectionTitleId={`${id}-title`} />
          </section>
        ))}
      </div>
      <LegalSectionPosition aliases={aliases} fallback={fallback} locale={locale} />
    </LegalDocumentFrame>
  );
}
