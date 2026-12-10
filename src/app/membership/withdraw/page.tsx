import Link from "next/link";
import { notFound } from "next/navigation";
import { MembershipDeclarationForm } from "@/components/membership-declaration-form";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipLocale } from "@/lib/membership-copy";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function DeclarationPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!renewalTestEnabled()) notFound();
  const locale = membershipLocale((await searchParams).lang);
  return <main lang={locale} className="mx-auto max-w-xl px-5 py-8">
    <h1 className="v6-h1">{locale === "de" ? "Vertrag widerrufen" : "Withdraw from your contract"}</h1>
    <Link className="v6-link mt-2 inline-block text-sm" href={locale === "de" ? "/membership/withdraw" : "/membership/withdraw?lang=de"} lang={locale === "de" ? "en" : "de"}>{locale === "de" ? "Read in English" : "Auf Deutsch lesen"}</Link>
    <MembershipDeclarationForm locale={locale} withdraw={true} />
  </main>;
}
