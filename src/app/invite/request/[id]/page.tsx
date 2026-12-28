import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { InvitationRequestCard } from "@/components/invitation-request-card";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { currentUser, isMember } from "@/lib/session";
import { ownedInvitationRequest } from "@/lib/shared-invitation-requests";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invitation request · SimbaCasa" };

/** Where "View request" in our Telegram message leads. */
export default async function InvitationRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: `/invite/request/${id}` })}`);
  if (user.isBanned || !isMember(user)) redirect("/join");
  const request = z.uuid().safeParse(id).success ? await ownedInvitationRequest(user.id, id) : null;

  return (
    <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] sm:my-10">
      <div className="border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong">
        <WindowTitleBar label={<span className="py-1">Invitation request</span>} />
        <div className="space-y-4 px-4 py-4 sm:px-5">
          {request ? <>
            <h1 className="v6-h1 text-balance text-petrol [overflow-wrap:anywhere]">{request.firstName} would like to join.</h1>
            <InvitationRequestCard request={request} explain />
          </> : <>
            <h1 className="v6-h1 text-balance text-petrol">We can’t find this request here.</h1>
            <p>You’re signed in as <strong>{user.name?.trim() || "a member"}</strong>. If the request was sent to another account of yours, sign in with that one. Requests also disappear after 30 days.</p>
          </>}
          <Link href="/invite" className="v6-link inline-flex min-h-11 items-center">All your invitations</Link>
        </div>
      </div>
    </section>
  );
}
