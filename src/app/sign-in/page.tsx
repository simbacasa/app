import { TelegramInterruption } from "@/components/telegram-interruption";
import { onboardingReady } from "@/lib/onboarding-progress";
import { redirect } from "next/navigation";
import { onboardingReturnPath, publishingReturnPath } from "@/lib/onboarding-return";
import { currentUser } from "@/lib/session";
import { TelegramEntry } from "@/components/telegram-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · SimbaCasa" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string; reconnect?: string; lang?: string }>;
}) {
  const { next, error, reconnect, lang } = await searchParams;
  const destination = onboardingReturnPath(next);
  const publishing = publishingReturnPath(destination);
  const reconnectPublisher = reconnect === "telegram" ? publishing : null;
  if (publishing && !reconnectPublisher && await currentUser()) redirect(publishing);

  if (next === "/" && !reconnect) {
    const viewer = await currentUser();
    if (viewer && onboardingReady(viewer)) redirect("/");
  }

  const params = new URLSearchParams({ ...(destination ? { next: destination } : {}),
    ...(reconnectPublisher ? { reconnect: "telegram" } : {}), ...(lang === "de" ? { lang } : {}) });
  const query = params.size ? `?${params}` : "";
  if (error) return <TelegramInterruption reason="sign-in" retry={`/sign-in${query}`} de={lang === "de"} />;
  return <TelegramEntry next={reconnectPublisher || `/join${query}`} errorReturn={`/sign-in${query}`} failed={false} de={lang === "de"} />;
}
