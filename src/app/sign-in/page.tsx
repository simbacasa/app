import { Suspense } from "react";
import { SignInForm } from "@/components/sign-in-form";
import { isTelegramConfigured } from "@/lib/env";
import { DEV_TEST_MEMBERS, isDevSignInEnabled, testSignInNeedsCode } from "@/lib/dev-sign-in";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · SimbaCasa" };

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="v3-title text-[clamp(2.25rem,1.6rem+2.6vw,3.25rem)]">Come on in.</h1>
      <p className="mt-3 text-sm text-ink-muted">
        Sign in with Telegram to share a home, introduce yourself or say hello to a host.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <SignInForm telegram={isTelegramConfigured()}
                      testMembers={isDevSignInEnabled() ? [...DEV_TEST_MEMBERS] : []} needsCode={testSignInNeedsCode()} />
        </Suspense>
      </div>
    </div>
  );
}
