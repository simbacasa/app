import Image from "next/image";
import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { HomepageStory } from "./homepage-story";
import styles from "./homepage-story.module.css";
import { IllustratedCard } from "./noticeglobe/illustrated-card";
import { ApplicationScene } from "./v6/application-scene";

/** Invented on purpose: only drawings, never a price, a date or a link. */
const EXAMPLES = [
  ["home", "Lisbon", "PT", "Home offer", "Two rooms, a balcony and plenty of plants."],
  ["search", "Berlin", "DE", "Home seeker", "Looking for a room in Berlin with a proper kitchen."],
] as const;

/** What someone sees after opening an invite link: the invitation, the walk and the sign-in at the door. */
export function InvitationLanding({ inviter, signIn, children }: { inviter: string | null; signIn: ReactNode; children?: ReactNode }) {
  return <HomepageStory invitation={{ inviter, examples: EXAMPLES.map(([category, name, country, kind, detail]) => <IllustratedCard key={name} place={{ name, country }} category={category} de={false} example={{ kind, detail }} />), opening: <>
    <h1 className="v6-display text-petrol" aria-label="You’re invited to SimbaCasa">
      {["You’re", "invited", "to"].map((word, i) => <Fragment key={word}>{i > 0 && " "}<span style={{ "--word": i } as CSSProperties}>{word}</span></Fragment>)}
    </h1>
    <Image src="/brand/simbacasa-golden-wordmark.webp" alt="SimbaCasa" width={720} height={240} sizes="(max-width: 560px) 90vw, 512px" loading="eager" fetchPriority="high"
      className="mx-auto h-auto" />
    <p className={styles.about}>Feeling Home, Wherever You Are!</p>
    {children}
  </>, signIn: <>
    {signIn}
    <p className="mt-3 text-sm text-ink-muted">We use Telegram so members can reach each other. The application only takes a few minutes.</p>
    <p className="mt-2 text-sm text-ink-muted">{inviter ?? "The member who invited you"} will be notified when you join.</p>
    <Link href="/legal#privacy" className="v6-link relative mt-1 inline-block text-sm font-normal !text-ink-muted after:absolute after:-inset-2">Privacy Notice</Link>
  </> }} />;
}

export function ApplicationIdentityIntro({ href }: { href: string }) {
  return <section className="onboarding-panel onboarding-centred space-y-3 text-center">
    <ApplicationScene scene="identity" wide />
    <h1 className="v6-h1">Built on trust.</h1>
    <p>Knowing who we share our homes with matters. That’s why every member completes an identity check.</p>
    <Link className="btn btn-primary" href={href}>Verify my identity</Link>
    <div><Link href="/legal#privacy" className="v6-link inline-flex min-h-11 items-center text-sm">Privacy Notice</Link></div>
  </section>;
}
