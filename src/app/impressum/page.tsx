import { LegalPage } from "@/components/legal-document";
import { legalNoticeDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Legal Notice · SimbaCasa" };

export default function LegalNoticePage() {
  return <LegalPage {...legalNoticeDocuments} />;
}
