import { legalLanguage } from "@/lib/legal-language";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { HouseRulesContent } from "@/components/house-rules";
import { Clipboard } from "@/components/v6/clipboard";

export const metadata = { title: "House Rules · SimbaCasa" };

export default async function HouseRulesPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = legalLanguage((await searchParams).lang);
  return (
    <section aria-label="House Rules" className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-xl sm:my-10">
      <Clipboard><div lang={locale}>
        <div className="flex justify-end"><LegalLanguageSelector locale={locale} /></div>
        <HouseRulesContent standalone de={locale === "de"} />
      </div></Clipboard>
    </section>
  );
}
