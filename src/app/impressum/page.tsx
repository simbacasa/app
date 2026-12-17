import { legalLanguage } from "@/lib/legal-language";
import { LegalPage } from "@/components/legal-document";
import { legalNoticeDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Legal Notice · SimbaCasa" };

export default async function LegalNoticePage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = legalLanguage((await searchParams).lang);
  return <LegalPage locale={locale} {...legalNoticeDocuments} />;
}
