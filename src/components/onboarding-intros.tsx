import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HomepageStory } from "./homepage-story";
import { ApplicationScene } from "./v6/application-scene";

/** What someone sees first after opening an invite link. The walk and the same sign-in follow below. */
export function InvitationLanding({ inviter, signIn, signInAtDoor, children }: {
  inviter: string | null; signIn: ReactNode; signInAtDoor: ReactNode; children?: ReactNode;
}) {
  return <HomepageStory invitation={{ inviter, signIn: signInAtDoor, opening: <>
    <h1 className="v6-h1 text-petrol" aria-label="You’re invited to SimbaCasa">You’re invited to</h1>
    <Image src="/brand/simbacasa-golden-wordmark.webp" alt="SimbaCasa" width={720} height={240} sizes="260px" loading="eager" fetchPriority="high"
      className="mx-auto h-auto w-[260px] max-w-full object-contain" />
    {children}
    <div className="mt-1 w-full max-w-64">{signIn}</div>
    <Link href="/legal#privacy" className="v6-link relative block text-xs font-normal leading-5 !text-ink-muted after:absolute after:-inset-2">Privacy Notice</Link>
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
