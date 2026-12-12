import { LegalPage } from "@/components/legal-document";
import { termsDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Terms and Conditions · SimbaCasa" };

export default function TermsPage() {
  return <LegalPage en={termsDocuments.en} de={termsDocuments.de} />;
}
