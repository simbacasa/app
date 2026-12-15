import Link from "next/link";
import { notFound } from "next/navigation";
import { TelegramInterruption } from "@/components/telegram-interruption";

export default async function TelegramInterruptionsPreview({ searchParams }: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { state, lang } = await searchParams;
  if (state === "before") return <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
    <h1 className="v6-h1">We couldn’t check your Telegram membership.</h1>
    <p className="mt-3 text-body text-ink-muted">Please try again in a moment.</p>
    <div className="mt-5 flex flex-wrap gap-3">
      <Link href="/join" className="btn btn-primary">Try again</Link>
      <Link href="/" className="btn btn-secondary">Back to homepage</Link>
    </div>
  </div>;
  return <TelegramInterruption reason={state === "sign-in" ? "sign-in" : "membership"} retry="/join" de={lang === "de"} />;
}
