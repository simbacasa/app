import { redirect } from "next/navigation";
import Link from "next/link";
import { canResumeApplication } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { findInviter } from "@/lib/invites";
import { JoinPage } from "@/components/join-page";

export const dynamic = "force-dynamic";
export const metadata = { title: "You're invited · SimbaCasa", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** A member's personal invite link. */
export default async function JoinThroughInvitePage({ params, searchParams }: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ error?: string; step?: string; lang?: string; next?: string }>;
}) {
  const { code } = await params;
  const [viewer, inviter, { error, step, lang, next }] = await Promise.all([currentUser(), findInviter(code), searchParams]);

  if (!inviter) {
    if (viewer && !viewer.isBanned && (canResumeApplication(viewer) || viewer.memberStatus === "member")) {
      const query = new URLSearchParams({ ...(next ? { next } : {}), ...(lang === "de" ? { lang } : {}) });
      redirect(query.size ? `/join?${query}` : "/join");
    }
    const de = lang === "de";
    const groupQuery = new URLSearchParams({ step: "telegram", ...(de ? { lang: "de" } : {}), ...(next ? { next } : {}) });
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-2xl font-medium tracking-tight">{de ? "Dieser Einladungslink funktioniert nicht" : "This invitation link doesn’t work"}</h1>
        <p className="mt-3 text-sm text-ink-soft">
          {de ? "Bitte die Person, die dich eingeladen hat, um einen neuen Link." : "Ask the person who invited you for a new link."}
        </p>
        <p className="mt-4 text-sm text-ink-soft">
          {de ? "Wenn du bereits in der SimbaCasa-Telegram-Gruppe bist, kannst du deine Mitgliedschaft prüfen lassen." : "Already in the SimbaCasa Telegram group? You can verify your group membership to apply."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link href={`/join?${groupQuery}`} className="btn btn-primary">{de ? "Über Telegram fortfahren" : "Continue with Telegram"}</Link>
          <Link href={de ? "/?lang=de#noticeglobe-heading" : "/#noticeglobe-heading"} className="v6-link">{de ? "Unsere Welt entdecken" : "Discover our world"}</Link>
        </div>
      </div>
    );
  }

  return <JoinPage viewer={viewer} code={code} inviter={inviter} step={step} next={next} failed={Boolean(error)} de={lang === "de"} />;
}
