import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinForm } from "@/components/join-form";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { CompletionBody } from "@/components/v6/completion-banner";
import { TelevisionPattern } from "@/components/v6/television-pattern";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export default async function OnboardingReview({ searchParams }: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { state, lang } = await searchParams;
  if (state === "regular") return <div data-focused-screen className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
    <JoinForm de={lang === "de"} code={null} defaultApplication={null} />
  </div>;
  return <div data-focused-screen={state !== "before" ? true : undefined} className="mx-auto max-w-xl px-5 py-8">
    {state === "before" ? <section className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]">
      <WindowTitleBar label="SimbaCasa" />
      <TelevisionPattern message="TRANSMISSION" code="RECEIVED" received />
      <CompletionBody headline="Over to us!" actions={<>
        <Link href="/" className="btn btn-primary">Back home</Link>
        <Link href="/privacy#id-photos" className="v6-link inline-flex min-h-11 items-center text-sm">How we handle your ID photos</Link>
      </>}>
        <p>Your application has reached us. We&apos;ll be in touch once we&apos;ve reviewed it.</p>
        <p>Awaiting review. We&apos;ll send you an update on Telegram.</p>
        <p className="text-sm italic">Stay tuned...</p>
      </CompletionBody>
    </section> : <ApplicationTransmission de={lang === "de"} />}
  </div>;
}
