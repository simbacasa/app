import { TelegramEntry } from "@/components/telegram-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · SimbaCasa" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const query = typeof next === "string" ? `?${new URLSearchParams({ next })}` : "";
  return <TelegramEntry next={`/join${query}`} errorReturn={`/sign-in${query}`} failed={Boolean(error)} />;
}
