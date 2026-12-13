import { currentUser } from "@/lib/session";
import { billingFor } from "@/lib/membership-renewal";
import { notFound } from "next/navigation";
import { MembershipDeclarationForm } from "@/components/membership-declaration-form";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipLocale } from "@/lib/membership-copy";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function DeclarationPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!renewalTestEnabled()) notFound();
  const locale = membershipLocale((await searchParams).lang);
  const member = await currentUser().catch(() => null);
  const billing = member ? await billingFor(member.id).catch(() => null) : null;
  return <MembershipDeclarationForm locale={locale} withdraw={false}
    prefill={{ name: member?.name ?? undefined, email: billing?.email || undefined, contractRef: billing?.subscriptionId ?? undefined }} />;
}
