import { LegalPage } from "@/components/legal-document";
import { privacyDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Privacy Notice · SimbaCasa" };

export default function PrivacyPage() {
  return <LegalPage en={privacyDocuments.en} de={privacyDocuments.de} />;
}
