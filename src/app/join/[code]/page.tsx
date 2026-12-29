import { redirect } from "next/navigation";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { canResumeApplication } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { findInviter } from "@/lib/invites";
import { JoinPage } from "@/components/join-page";
import { KeepInvitation } from "@/components/kept-invitation";
import { socialMetadata } from "@/lib/social-metadata";

export const dynamic = "force-dynamic";
const previewTitle = "You’re invited to SimbaCasa";
// The preview never names the member who sent the link.
export const metadata = {
  title: "You're invited · SimbaCasa", robots: { index: false, follow: false }, referrer: "same-origin" as const,
  openGraph: { ...socialMetadata.openGraph, title: previewTitle },
  twitter: { ...socialMetadata.twitter, title: previewTitle },
};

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
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <KeepInvitation code={code} open={false} />
        <h1 className="v6-h1">{de ? "Dieser Einladungslink funktioniert nicht" : "This invitation link doesn’t work"}</h1>
        <p className="mt-3 text-sm text-ink-soft">
          {de ? "Bitte die Person, die dich eingeladen hat, um einen neuen Link." : "Ask the person who invited you for a new link."}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link href={de ? "/?lang=de&browse=1#noticeglobe-heading" : "/?browse=1#noticeglobe-heading"} className="v6-link">{de ? "Unsere Welt entdecken" : "Discover our world"}</Link>
        </div>
      </div>
    );
  }

  return <>
    <KeepInvitation code={code} open={!viewer} />
    <JoinPage viewer={viewer} code={code} inviter={inviter} step={step} next={next} failed={Boolean(error)} de={lang === "de"} />
  </>;
}
