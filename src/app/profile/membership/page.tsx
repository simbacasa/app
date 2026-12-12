import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { loadPersonalMembership } from "@/lib/personal-membership";
import { membershipLocale } from "@/lib/membership-copy";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { PersonalMembership } from "@/components/personal-membership";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };

export default async function ProfileMembership({ searchParams }: { searchParams: Promise<{ checkout?: string; lang?: string }> }) {
  const [user, { checkout, lang }] = await Promise.all([currentUser(), searchParams]);
  if (!user || user.isBanned) redirect("/sign-in?next=/profile/membership");
  const { available, billing, payments } = await loadPersonalMembership(user.id);
  const locale = membershipLocale(lang);
  return (
    <div className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background shadow-[4px_4px_0_var(--color-petrol-deep)]">
      <WindowTitleBar label={<h1>{locale === "de" ? "Deine Mitgliedschaft" : "Your membership"}</h1>} />
      <div className="space-y-3 p-4 sm:p-5">
        <BackLink href="/profile">{locale === "de" ? "Zurück zum Profil" : "Back to profile"}</BackLink>
        <PersonalMembership user={user} billing={billing} payments={payments} available={available} locale={locale} checkout={checkout} standalone />
      </div>
    </div>
  );
}
