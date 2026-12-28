import { isLocalPreviewWithoutDatabase } from "@/lib/env";
import { currentUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { needsApplicationInvitation } from "@/lib/onboarding-progress";
import { acceptedInvitationCode } from "@/lib/shared-invitation-requests";
import { JoinPage } from "@/components/join-page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join · SimbaCasa" };

/** Joining without an invite link, or checking where your request stands. */
export default async function JoinWithoutInvitePage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string; step?: string; lang?: string; followup?: string }>;
}) {
  const [viewer, { next, error, step, lang, followup }] = await Promise.all([
    isLocalPreviewWithoutDatabase() ? null : currentUser(),
    searchParams,
  ]);
  // A member said yes to their request, but they came here without the link.
  const invited = viewer && !viewer.isBanned && needsApplicationInvitation(viewer) ? await acceptedInvitationCode(viewer.id) : null;
  if (invited) redirect(`/join/${encodeURIComponent(invited)}${next ? `?${new URLSearchParams({ next })}` : ""}`);
  return <JoinPage viewer={viewer} code={null} inviter={null} next={next} step={step} followup={followup} failed={Boolean(error)} de={lang === "de"} />;
}
