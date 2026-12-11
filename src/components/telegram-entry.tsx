import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import Link from "next/link";
import type { ReactNode } from "react";
import { LionSeal } from "./v6/lion-seal";
import { SignInForm } from "./sign-in-form";
import { isTelegramConfigured } from "@/lib/env";
import { getDevTestMembers, isLocalDemoSignInEnabled } from "@/lib/dev-sign-in";

export async function TelegramEntry({ next, errorReturn, failed, children }: {
  next: string;
  errorReturn: string;
  failed: boolean;
  children?: ReactNode;
}) {
  const choices = getDevTestMembers();
  const accounts = choices.length
    ? await getDb().select({ id: users.id }).from(users)
        .where(inArray(users.id, choices.map(choice => choice.id))).catch(() => [])
    : [];
  const availableIds = new Set(accounts.map(account => account.id));
  const testMembers = choices.filter(choice => availableIds.has(choice.id));
  return (
    <section className="mx-auto max-w-lg px-5 pt-9 pb-14 text-center sm:pt-14 sm:pb-20">
      <LionSeal size={56} />
      <h1 className="v6-display mt-5 text-balance text-petrol">Make yourself at home.</h1>
      <p className="mx-auto mt-3 max-w-xs text-pretty leading-relaxed text-ink-muted">
        Already part of SimbaCasa or joining us for the first time? Come on in.
      </p>
      {children}
      <div className="mx-auto mt-6 max-w-xs">
        <SignInForm telegram={isTelegramConfigured()} next={next} errorReturn={errorReturn} failed={failed}
                    testMembers={testMembers}
                    testCodeRequired={!isLocalDemoSignInEnabled()}>
          <p className="mt-4 text-pretty text-sm leading-relaxed text-ink-muted">
            New here? We&apos;ll guide you through a few simple steps to join the community.
          </p>
          <Link href="/about" className="v6-link mt-3 inline-flex min-h-11 items-center">Get to know SimbaCasa</Link>
        </SignInForm>
      </div>
    </section>
  );
}
