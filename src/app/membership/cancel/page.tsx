import { notFound } from "next/navigation";
import { MembershipDeclarationForm } from "@/components/membership-declaration-form";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipLocale } from "@/lib/membership-copy";
import { membershipDeclarationPrefill } from "@/lib/membership-declaration-prefill";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function DeclarationPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!renewalTestEnabled()) notFound();
  const locale = membershipLocale((await searchParams).lang);
  const prefill = await membershipDeclarationPrefill(locale);
  return <MembershipDeclarationForm locale={locale} withdraw={false} prefill={prefill?.details} />;
}
