import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { introductionsEnabled } from "@/lib/pilot-flags";
import { introductionsFor } from "@/lib/introductions";
import { IntroActions, IntroPauseToggle } from "@/components/intro-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Introductions · SimbaCasa" };

const STATUS: Record<string, string> = {
  pending: "Waiting for an answer", accepted: "Accepted: details sent by the bot",
  declined: "Not available", cancelled: "Cancelled", expired: "Expired",
};

/** Prototype (P0-H): introduction requests, for members the bot can't reach and as a record. */
export default async function IntroductionsPage() {
  if (!introductionsEnabled()) notFound();
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/introductions");
  const items = await introductionsFor(user.id);
  const incoming = items.filter((i) => i.incoming);
  const sent = items.filter((i) => !i.incoming);

  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      <p className="v6-edition">Prototype · Introductions</p>
      <h1 className="v6-h1 mt-3">Introductions.</h1>
      <p className="mt-3 max-w-prose text-body text-ink-muted">
        Members ask the SimbaCasa bot to introduce them. Nothing is shared until you accept,
        and then only what you choose. No public username needed.
      </p>
      <IntroPauseToggle paused={user.introRequestsPaused} />

      <h2 className="v6-h2 mt-8 border-t border-[#E8E1D6] pt-6">For you.</h2>
      {incoming.length === 0 ? <p className="mt-2 text-sm text-ink-muted">No requests yet.</p> : incoming.map((i) => (
        <article key={i.id} className="border-b border-[#E8E1D6] py-4">
          <p className="font-medium">{i.requesterName ?? "A member"} · {i.title ?? "your place"}</p>
          <p className="text-sm text-ink-muted">{STATUS[i.status] ?? i.status}</p>
          {i.status === "pending" && <IntroActions id={i.id} hasUsername={Boolean(user.telegramHandle)} />}
        </article>
      ))}

      <h2 className="v6-h2 mt-8 border-t border-[#E8E1D6] pt-6">Sent.</h2>
      {sent.length === 0 ? <p className="mt-2 text-sm text-ink-muted">You haven&apos;t asked for an introduction yet.</p> : sent.map((i) => (
        <article key={i.id} className="border-b border-[#E8E1D6] py-4">
          <p className="font-medium">{i.title ?? "A place"}</p>
          <p className="text-sm text-ink-muted">{STATUS[i.status] ?? i.status}</p>
        </article>
      ))}
    </div>
  );
}
