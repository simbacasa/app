import Link from "next/link";
import { WindowTitleBar } from "./window-title-bar";
import { CompletionBanner, CompletionBody } from "./completion-banner";
import { ROARING_MEMBERSHIP_NAME, billingDate, contribution, type MembershipLocale } from "@/lib/membership-contract";

export function MembershipCelebration({ locale, periodEnd, renewalAt, cents, play = true, onboarding = false }: {
  locale: MembershipLocale;
  periodEnd: Date;
  renewalAt?: Date | null;
  cents?: number | null;
  play?: boolean;
  onboarding?: boolean;
}) {
  const de = locale === "de";
  return (
    <section className={onboarding ? "onboarding-panel v6-moment" : "special-window v6-moment border border-petrol bg-paper shadow-[3px_3px_0_var(--color-line-strong)]"}
      lang={locale} aria-label={de ? "Mitgliedschaft bestätigt" : "Membership confirmed"}>
      {!onboarding && <WindowTitleBar label={<h1>{ROARING_MEMBERSHIP_NAME}</h1>} />}
      <CompletionBanner scene="membership" play={play} locale={locale} />
      <CompletionBody primaryHeading={onboarding} headline={de ? "Danke fürs Mitbrüllen!" : "Thank you for roaring!"} actions={<>
        <Link href={de ? "/explore?lang=de" : "/explore"} className="btn btn-primary">{de ? "SimbaCasa entdecken" : "Explore SimbaCasa"}</Link>
        <Link href={`/membership?lang=${locale}`} className="v6-link action-text inline-flex min-h-11 items-center">{de ? "Mitgliedschaft verwalten" : "Manage membership"}</Link>
      </>}>
        <p>{de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}</p>
        <p role="status">{de ? "Deine Mitgliedschaft ist jetzt aktiv." : "Your membership is now active."}</p>
        <p>{cents != null && <>{contribution(cents, locale)} {de ? "bezahlt" : "paid"}. </>}
          {renewalAt ? (de ? "Nächste Verlängerung am" : "Next renewal on") : (de ? "Aktiv bis" : "Active until")}{" "}
          <strong>{billingDate(renewalAt ?? periodEnd, locale)}</strong>.
        </p>
        <p><Link href={de ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"} className="v6-link">{de ? "Mitgliedschaftsbedingungen" : "Membership terms"}</Link></p>
      </CompletionBody>
    </section>
  );
}
