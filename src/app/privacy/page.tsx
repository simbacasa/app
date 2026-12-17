import { legalLanguage } from "@/lib/legal-language";
import { LegalPage } from "@/components/legal-document";
import { privacyDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Privacy Notice · SimbaCasa" };

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = legalLanguage((await searchParams).lang);
  return <LegalPage locale={locale} en={privacyDocuments.en} de={privacyDocuments.de} />;
}
