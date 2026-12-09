import { currentUser } from "@/lib/session";
import { JoinPage } from "@/components/join-page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join · SimbaCasa" };

/** Joining without an invite link, or checking where your request stands. */
export default async function JoinWithoutInvitePage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string; step?: string }>;
}) {
  const [viewer, { next, error, step }] = await Promise.all([currentUser(), searchParams]);
  return <JoinPage viewer={viewer} code={null} inviter={null} next={next} step={step} failed={Boolean(error)} />;
}
