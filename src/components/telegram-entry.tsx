import { InvitationLanding } from "./onboarding-intros";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { Suspense, type ReactNode } from "react";
import { ApplicationScene } from "./v6/application-scene";
import { SignInForm } from "./sign-in-form";
import { isLocalPreviewWithoutDatabase, isTelegramConfigured } from "@/lib/env";
import { getDevTestMembers, isLocalDemoSignInEnabled } from "@/lib/dev-sign-in";

type EntryProps = {
  next: string;
  errorReturn: string;
  failed: boolean;
  children?: ReactNode;
  de?: boolean;
  groupEntry?: boolean;
  explainMessages?: boolean;
  autoStart?: boolean;
  invitationDesign?: boolean;
  comingHome?: boolean;
  testAccounts?: boolean;
};

export function TelegramEntry({ next, errorReturn, failed, children, de = false, invited = false, embedded = false, groupEntry = false, autoStart = false, comingHome = false, testAccounts = false, inviterName = null, inviteCode = null }: EntryProps & { inviteCode?: string | null; embedded?: boolean; invited?: boolean; inviterName?: string | null }) {
  if (invited && !embedded && !de) return <InvitationLanding inviter={inviterName} code={inviteCode} signIn={
    <Suspense fallback={<p role="status">Loading sign-in options…</p>}>
      <TelegramEntryForm next={next} errorReturn={errorReturn} failed={failed} explainMessages autoStart={autoStart} invitationDesign />
    </Suspense>
  }>{children}</InvitationLanding>;
  const Heading = embedded ? "h3" : "h1";
  const content = (
    <>
      <Heading className="v6-h1 text-balance text-petrol">{invited ? (de ? "Du bist zu SimbaCasa eingeladen." : "You’ve been invited to SimbaCasa.") : groupEntry ? (de ? "Willkommen bei SimbaCasa." : "Welcome to SimbaCasa.") : (de ? "Schön, dass du da bist." : "Make yourself at home.")}</Heading>
      <p className="mt-2 text-pretty leading-relaxed text-ink-muted">
        {invited ? (de ? "Verbinde Telegram, um deine Bewerbung zu starten." : "Connect Telegram to start your application.")
          : (de ? "Melde dich mit deinem Telegram-Konto an." : "Sign in with your Telegram account.")}
      </p>
      {children}
      <div className={comingHome ? "mx-auto mt-5 w-full max-w-[21rem]" : "mt-5"}>
        <Suspense fallback={<p role="status" className="text-sm text-ink-muted">{de ? "Anmeldung wird geladen…" : "Loading sign-in options…"}</p>}>
          <TelegramEntryForm next={next} errorReturn={errorReturn} failed={failed} de={de} groupEntry={groupEntry} explainMessages={invited || groupEntry} autoStart={autoStart} testAccounts={testAccounts} />
        </Suspense>
      </div>
    </>
  );
  if (embedded) return content;

  return (
    <section className="onboarding-panel onboarding-centred text-center">
      {comingHome && <picture className="mx-auto mb-4 block max-w-[21rem]">
        <source media="(prefers-reduced-motion: no-preference)" srcSet="/onboarding/coming-home.png" />
        {/* Serve the supplied APNG directly so its animation is preserved. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/onboarding/coming-home-poster.png" alt="" width={164} height={80}
          className="block h-auto w-full [image-rendering:pixelated]" />
      </picture>}
      {invited && <ApplicationScene scene="invitation" wide />}
      {content}
    </section>
  );
}

export async function TelegramEntryForm({ testAccounts = false, ...props }: Omit<EntryProps, "children">) {
  if (isLocalPreviewWithoutDatabase()) {
    return <p className="text-sm text-ink-muted">{props.de
      ? "Die Anmeldung ist in dieser lokalen Vorschau ohne Datenbank nicht verfügbar."
      : "Sign-in requires a database and is unavailable in this local preview."}</p>;
  }
  // On staging, testers arrive with their own Telegram account. The test accounts wait at /sign-in?test=1.
  const offerTestAccounts = testAccounts || isLocalDemoSignInEnabled() || !isTelegramConfigured();
  const choices = offerTestAccounts ? getDevTestMembers() : [];
  let testMembers: typeof choices = [];
  if (choices.length) {
    try {
      const accounts = await getDb().select({ id: users.id }).from(users)
        .where(inArray(users.id, choices.map(choice => choice.id)));
      const availableIds = new Set(accounts.map(account => account.id));
      testMembers = choices.filter(choice => availableIds.has(choice.id));
    } catch {
      // The Telegram flow can still render when the local test database is unavailable.
    }
  }
  return (
    <SignInForm {...props} telegram={isTelegramConfigured()} testMembers={testMembers}
                connectLabel={props.invitationDesign ? "Connect Telegram" : undefined} testCodeRequired={!isLocalDemoSignInEnabled()} testAccountsClosed={props.invitationDesign}>
      {!props.invitationDesign && <>
      <p className="mt-4 text-pretty text-sm leading-relaxed text-ink-muted">
        {props.de ? "Mit einer Einladung kannst du dich bei SimbaCasa bewerben." : "New here? You can apply with an invite from a member or if you’re already in our Telegram group."}
      </p>
      <Link href="/about" className="v6-link action-text mt-3 inline-flex min-h-11 items-center">{props.de ? "SimbaCasa kennenlernen" : "Get to know SimbaCasa"}</Link>
      </>}
    </SignInForm>
  );
}
