import { isLocalPreviewWithoutDatabase } from "@/lib/env";
import { TelegramInterruption } from "@/components/telegram-interruption";
import { onboardingEntryPath, onboardingReady } from "@/lib/onboarding-progress";
import { redirect } from "next/navigation";
import { joiningActivationReturnPath, onboardingReturnPath, publishingReturnPath, verificationReturnDestination } from "@/lib/onboarding-return";
import { currentUser } from "@/lib/session";
import { TelegramEntry } from "@/components/telegram-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · SimbaCasa" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string; reconnect?: string; lang?: string; welcome?: string; test?: string }>;
}) {
  const { next, error, reconnect, lang, welcome, test } = await searchParams;
  const fromWelcome = welcome === "1";
  const activation = fromWelcome ? null : joiningActivationReturnPath(next);
  const destination = fromWelcome ? (lang === "de" ? "/explore?lang=de" : "/explore") : onboardingReturnPath(next) ?? verificationReturnDestination(next);
  const publishing = publishingReturnPath(destination);
  const reconnectPublisher = reconnect === "telegram" ? publishing : null;
  const viewer = reconnectPublisher || isLocalPreviewWithoutDatabase() ? null : await currentUser();
  if (viewer && activation) redirect(activation);
  if (viewer && onboardingReady(viewer)) redirect(destination ?? (lang === "de" ? "/?lang=de" : "/"));

  const resume = activation ?? destination;
  const params = new URLSearchParams({ ...(resume ? { next: resume } : {}),
    ...(reconnectPublisher ? { reconnect: "telegram" } : {}), ...(lang === "de" ? { lang } : {}) });
  const query = params.size ? `?${params}` : "";
  if (viewer) redirect(onboardingEntryPath(viewer, destination, lang === "de"));
  if (error) return <TelegramInterruption reason="sign-in" retry={`/sign-in${query}`} de={lang === "de"} />;
  return <TelegramEntry next={reconnectPublisher || activation || `/join${query}`} errorReturn={`/sign-in${query}`} failed={false} de={lang === "de"} autoStart={fromWelcome} comingHome testAccounts={test === "1"} />;
}
