import { LegalPage } from "@/components/legal-document";
import { termsDocuments } from "@/lib/legal-documents";

export const metadata = { title: "Withdrawal information · SimbaCasa" };

export default function WithdrawalInformationPage() {
  const en = termsDocuments.en;
  const de = termsDocuments.de;
  return <LegalPage
    en={{ ...en, title: "Withdrawal information", sections: en.sections.filter(section => section.id === "withdrawal-information") }}
    de={{ ...de, title: "Widerrufsbelehrung", sections: de.sections.filter(section => section.id === "widerrufsbelehrung") }}
  />;
}
