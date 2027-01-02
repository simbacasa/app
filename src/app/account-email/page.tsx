import { catchUpOnVisit } from "@/lib/catch-up";
import { after } from "next/server";
import { approvedAwaitingEmail, onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { billingFor } from "@/lib/membership-renewal";
import { accountEmailRefused, pendingAccountEmail } from "@/lib/account-email";
import { AccountEmailForm } from "@/components/account-email-form";
import { ApplicationScene } from "@/components/v6/application-scene";

export const metadata = { robots: { index: false }, referrer: "no-referrer" as const };
export const maxDuration = 180; // catchUpOnVisit() runs after the page

export default async function AccountEmailPage({ searchParams }: { searchParams: Promise<{ lang?: string; status?: string; next?: string }> }) {
  const [viewer, query] = await Promise.all([currentUser(), searchParams]);
  const de = query.lang === "de";
  const suffix = de ? "?lang=de" : "";
  const next = onboardingReturnPath(query.next);
  const resume = next ? `/join?${new URLSearchParams({ next, ...(de ? { lang: "de" } : {}) })}` : null;
  const account = viewer && !viewer.isBanned ? viewer : null;
  if (account) after(() => catchUpOnVisit());
  const returnToWelcome = Boolean(query.status === "verified" && account?.joinRequestedAt && onboardingReady(account));
  const [pending, billing, refused] = account ? await Promise.all([
    pendingAccountEmail(account.id),
    account.accountEmail ? null : billingFor(account.id),
    accountEmailRefused(account.id),
  ]) : [];
  const suggested = billing?.email || (account?.emailVerified && !account.email.endsWith(".invalid") ? account.email : undefined);
  return <section data-focused-screen className="onboarding-panel onboarding-centred text-center" lang={de ? "de" : "en"}>
    <ApplicationScene scene="email" wide />
    <div className="mt-4 space-y-4">
      <h1 className="v6-h2 text-petrol">{de ? "Deine Konto-E-Mail" : "Your account email"}</h1>
      {query.status === "verified" && <p role="status">{de ? "Deine E-Mail-Adresse ist bestätigt." : "Your email address is verified."}</p>}
      {account && approvedAwaitingEmail(account) && <p>{de ? "Deine Bewerbung wurde angenommen. Bestätige noch deine E-Mail-Adresse, dann kannst du dein Profil aktivieren."
        : "Your application has been approved. Confirm your email address and you can activate your profile."}</p>}
      {query.status === "expired" && <p role="status">{viewer
        ? de ? "Dieser Link ist nicht mehr gültig. Fordere einen neuen an." : "This link is no longer valid. Request a new one."
        : de ? "Dieser Link wurde schon benutzt oder ist abgelaufen. Melde dich an, um deine E-Mail-Adresse zu prüfen."
          : "This link has expired or was already used. Sign in to check your email address."}</p>}
      {viewer && !viewer.isBanned ? <>
        <AccountEmailForm address={viewer.accountEmail ?? undefined} pending={pending} initialAddress={suggested} refused={refused} de={de} />
        <Link href={resume ?? (returnToWelcome ? `/verify${suffix}` : viewer.onboardingCompletedAt ? `/profile${suffix}` : `/join${suffix}`)} className="v6-link action-text inline-flex min-h-11 items-center">{de ? "Weiter zu SimbaCasa" : "Continue to SimbaCasa"}</Link>
      </> : <Link className="btn btn-primary" href={`/sign-in${suffix}`}>{de ? "Mit Telegram anmelden" : "Sign in with Telegram"}</Link>}
    </div>
  </section>;
}
