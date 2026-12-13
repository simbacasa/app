import { onboardingReady } from "@/lib/onboarding-progress";
import { redirect } from "next/navigation";
import { onboardingReturnPath, publishingReturnPath } from "@/lib/onboarding-return";
import { currentUser } from "@/lib/session";
import { TelegramEntry } from "@/components/telegram-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · SimbaCasa" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string; reconnect?: string }>;
}) {
  const { next, error, reconnect } = await searchParams;
  const destination = onboardingReturnPath(next);
  const publishing = publishingReturnPath(destination);
  const reconnectPublisher = reconnect === "telegram" ? publishing : null;
  if (publishing && !reconnectPublisher && await currentUser()) redirect(publishing);

  if (next === "/" && !reconnect) {
    const viewer = await currentUser();
    if (viewer && onboardingReady(viewer)) redirect("/");
  }

  const query = destination ? `?${new URLSearchParams({ next: destination, ...(reconnectPublisher ? { reconnect: "telegram" } : {}) })}` : "";
  return <TelegramEntry next={reconnectPublisher || `/join${query}`} errorReturn={`/sign-in${query}`} failed={Boolean(error)} />;
}
