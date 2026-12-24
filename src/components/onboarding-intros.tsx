import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ApplicationScene } from "./v6/application-scene";

export function InvitationLanding({ action, children }: { action: ReactNode; children?: ReactNode }) {
  return <section className="onboarding-panel space-y-3 text-center">
    <h1 className="v6-h3" aria-label="You’ve been invited to SimbaCasa">You’ve been invited to</h1>
    <Image src="/brand/simbacasa-golden-wordmark.webp" alt="SimbaCasa" width={260} height={72}
      className="mx-auto h-auto max-w-full object-contain" />
    <p className="italic">Feeling Home, Wherever You Are!</p>
    <ApplicationScene scene="invitation" />
    <p>Connect Telegram to start your application.</p>
    {action}
    <Link href="/legal#privacy" className="v6-link inline-flex min-h-11 items-center text-sm">Privacy Notice</Link>
    {children}
  </section>;
}

export function ApplicationIdentityIntro({ href }: { href: string }) {
  return <section className="onboarding-panel space-y-3 text-center">
    <ApplicationScene scene="identity" />
    <h1 className="v6-h1">Built on trust.</h1>
    <p>Knowing who we share our homes with matters. That’s why every member completes an identity check.</p>
    <Link className="btn btn-primary" href={href}>Verify my identity</Link>
    <div><Link href="/legal#privacy" className="v6-link inline-flex min-h-11 items-center text-sm">Privacy Notice</Link></div>
  </section>;
}
