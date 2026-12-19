import { and, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { membershipSupportContacts } from "@/db/schema";
import { currentUser, requireUser } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { requestMembershipContact } from "@/lib/membership-support";

export const metadata = { title: "Membership support · SimbaCasa", robots: { index: false } };

export default async function MembershipSupportPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const [user, { lang }] = await Promise.all([currentUser(), searchParams]);
  const de = lang === "de";
  const locale = de ? "de" : "en";
  const path = `/membership/support?lang=${locale}`;
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: path, lang: locale })}`);
  const eligible = onboardingReady(user);
  const [pending] = eligible ? await getDb().select({ userId: membershipSupportContacts.userId }).from(membershipSupportContacts)
    .where(and(eq(membershipSupportContacts.userId, user.id), isNull(membershipSupportContacts.contactedAt))) : [];

  async function submit() {
    "use server";
    const member = await requireUser();
    if (!onboardingReady(member)) redirect(`/join?lang=${locale}`);
    await requestMembershipContact(member.id);
    redirect(path);
  }

  return <section className="mx-auto max-w-xl px-5 py-8" lang={locale}>
    <Link href={`/membership?lang=${locale}#membership-hardship`} className="v6-link">{de ? "Zur Mitgliedschaft" : "Back to membership"}</Link>
    <h1 className="v6-h1 mt-4 text-petrol">{de ? "Vertraulicher Kontakt" : "Private membership support"}</h1>
    <p className="mt-3 text-ink-soft">{de
      ? "Bitte unser Team, sich bei dir zu melden. Nur berechtigte Mitarbeitende können deine Anfrage sehen. Bitte sende über dieses Formular keine Unterlagen oder sensiblen Finanzdaten. Wenn wir Nachweise brauchen, vereinbaren wir mit dir einen sicheren Weg."
      : "Ask our team to get in touch. Only authorised staff can see your request. Please leave documents and sensitive financial details out of this request. If we need evidence, we’ll arrange a secure way for you to share it."}</p>
    {!eligible ? <Link className="btn btn-primary mt-5" href={`/join?lang=${locale}`}>{de ? "Konto einrichten" : "Finish setting up your account"}</Link>
      : pending ? <p role="status" className="mt-5 text-petrol">{de ? "Deine Anfrage ist eingegangen. Wir melden uns bei dir." : "We’ve received your request. Our team will get in touch."}</p>
      : <form action={submit} className="mt-5">
        <button type="submit" className="btn btn-primary">{de ? "Um Rückmeldung bitten" : "Ask the team to get in touch"}</button>
      </form>}
  </section>;
}
