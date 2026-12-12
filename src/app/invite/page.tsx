import { redirect } from "next/navigation";
import { currentUser, isMember } from "@/lib/session";
import { InvitePanel } from "@/components/invite-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invite a friend · SimbaCasa" };

export default async function InvitePage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/invite");
  if (user.isBanned || !isMember(user)) redirect("/join");

  return (
    <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] sm:my-10">
      <div className="border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong">
        <WindowTitleBar label={<span className="py-1">Invite a friend</span>} />
        <div className="px-4 py-4 sm:px-5"><InvitePanel standalone /></div>
      </div>
    </section>
  );
}
