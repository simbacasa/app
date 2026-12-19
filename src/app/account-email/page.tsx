import { onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { billingFor } from "@/lib/membership-renewal";
import { pendingAccountEmail } from "@/lib/account-email";
import { AccountEmailForm } from "@/components/account-email-form";
import { ApplicationScene } from "@/components/v6/application-scene";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const metadata = { robots: { index: false }, referrer: "no-referrer" as const };

export default async function AccountEmailPage({ searchParams }: { searchParams: Promise<{ lang?: string; status?: string; next?: string }> }) {
  const [viewer, query] = await Promise.all([currentUser(), searchParams]);
  const de = query.lang === "de";
  const suffix = de ? "?lang=de" : "";
  const next = onboardingReturnPath(query.next);
  const resume = next ? `/join?${new URLSearchParams({ next, ...(de ? { lang: "de" } : {}) })}` : null;
  const account = viewer && !viewer.isBanned ? viewer : null;
  const returnToWelcome = Boolean(query.status === "verified" && account?.joinRequestedAt && onboardingReady(account));
  const [pending, billing] = account ? await Promise.all([
    pendingAccountEmail(account.id),
    account.accountEmail ? null : billingFor(account.id),
  ]) : [];
  const suggested = billing?.email || (account?.emailVerified && !account.email.endsWith(".invalid") ? account.email : undefined);
  return <section data-focused-screen className="special-window mx-auto my-6 w-[calc(100%-1.5rem)] max-w-md border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]" lang={de ? "de" : "en"}>
    <WindowTitleBar label="SimbaCasa" />
    <ApplicationScene scene="email" />
    <div className="space-y-4 p-5">
      <h1 className="v6-h2 text-petrol">{de ? "Deine Konto-E-Mail" : "Your account email"}</h1>
      {query.status === "verified" && <p role="status">{de ? "Deine E-Mail-Adresse ist bestätigt." : "Your email address is verified."}</p>}
      {query.status === "expired" && <p role="status">{de ? "Dieser Link ist nicht mehr gültig. Fordere einen neuen an." : "This link is no longer valid. Request a new one."}</p>}
      {viewer && !viewer.isBanned ? <>
        <AccountEmailForm address={viewer.accountEmail ?? undefined} pending={pending} initialAddress={suggested} de={de} />
        <Link href={resume ?? (returnToWelcome ? `/verify${suffix}` : viewer.onboardingCompletedAt ? `/profile${suffix}` : `/join${suffix}`)} className="v6-link inline-flex min-h-11 items-center">{de ? "Weiter zu SimbaCasa" : "Continue to SimbaCasa"}</Link>
      </> : <Link className="btn btn-primary" href={`/sign-in${suffix}`}>{de ? "Mit Telegram anmelden" : "Sign in with Telegram"}</Link>}
    </div>
  </section>;
}
