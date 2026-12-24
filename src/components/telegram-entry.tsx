import Image from "next/image";
import { HomeBanner } from "./v3/home-banner";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ApplicationScene } from "./v6/application-scene";
import { WindowTitleBar } from "./v6/window-title-bar";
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
};

export function TelegramEntry({ next, errorReturn, failed, children, de = false, invited = false, embedded = false, groupEntry = false, autoStart = false }: EntryProps & { embedded?: boolean; invited?: boolean }) {
  if (invited && !embedded && !de) return <>
    <HomeBanner quiet />
    <section className="mx-auto max-w-md space-y-3 px-5 py-8 text-center">
      <h1 className="v6-h3" aria-label="You’ve been invited to SimbaCasa">You’ve been invited to</h1>
      <Image src="/brand/simbacasa-golden-wordmark.webp" alt="SimbaCasa" width={260} height={72}
        className="mx-auto h-auto max-w-full object-contain" />
      <p className="italic">Feeling Home, Wherever You Are!</p>
      <ApplicationScene scene="invitation" />
      <p>Connect Telegram to start your application.</p>
      <Suspense fallback={<p role="status">Loading sign-in options…</p>}>
        <TelegramEntryForm next={next} errorReturn={errorReturn} failed={failed} explainMessages autoStart={autoStart} invitationDesign />
      </Suspense>
      <Link href="/legal#privacy" className="v6-link inline-flex min-h-11 items-center text-sm">Privacy Notice</Link>
      {children}
    </section>
  </>;
  const Heading = embedded ? "h3" : "h1";
  const content = (
    <>
      <Heading className="v6-h1 text-balance text-petrol">{invited ? (de ? "Du bist zu SimbaCasa eingeladen." : "You’ve been invited to SimbaCasa.") : groupEntry ? (de ? "Willkommen bei SimbaCasa." : "Welcome to SimbaCasa.") : (de ? "Schön, dass du da bist." : "Make yourself at home.")}</Heading>
      <p className="mt-2 text-pretty leading-relaxed text-ink-muted">
        {invited ? (de ? "Verbinde Telegram, um deine Bewerbung zu starten." : "Connect Telegram to start your application.")
          : (de ? "Melde dich mit deinem Telegram-Konto an." : "Sign in with your Telegram account.")}
      </p>
      {children}
      <div className="mt-5">
        <Suspense fallback={<p role="status" className="text-sm text-ink-muted">{de ? "Anmeldung wird geladen…" : "Loading sign-in options…"}</p>}>
          <TelegramEntryForm next={next} errorReturn={errorReturn} failed={failed} de={de} groupEntry={groupEntry} explainMessages={invited || groupEntry} autoStart={autoStart} />
        </Suspense>
      </div>
    </>
  );
  if (embedded) return content;

  return (
    <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] sm:my-10">
      <div className="border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong">
        <WindowTitleBar label={<span className="py-1">{de ? "Willkommen bei SimbaCasa" : "Welcome to SimbaCasa"}</span>} />
        {invited && <ApplicationScene scene="invitation" />}
        <div className="px-4 py-4 sm:px-5">{content}</div>
      </div>
    </section>
  );
}

async function TelegramEntryForm(props: Omit<EntryProps, "children">) {
  if (isLocalPreviewWithoutDatabase()) {
    return <p className="text-sm text-ink-muted">{props.de
      ? "Die Anmeldung ist in dieser lokalen Vorschau ohne Datenbank nicht verfügbar."
      : "Sign-in requires a database and is unavailable in this local preview."}</p>;
  }
  const choices = getDevTestMembers();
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
                connectLabel={props.invitationDesign ? "Connect Telegram" : undefined} testCodeRequired={!isLocalDemoSignInEnabled()}>
      {!props.invitationDesign && <>
      <p className="mt-4 text-pretty text-sm leading-relaxed text-ink-muted">
        {props.de ? "Mit einer Einladung kannst du dich bei SimbaCasa bewerben." : "If you’ve been invited, we’ll guide you through the application."}
      </p>
      <Link href="/about" className="v6-link mt-3 inline-flex min-h-11 items-center">{props.de ? "SimbaCasa kennenlernen" : "Get to know SimbaCasa"}</Link>
      </>}
    </SignInForm>
  );
}
