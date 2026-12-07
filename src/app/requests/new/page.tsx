import { redirect } from "next/navigation";
import { currentUser, isMember, needsIdCheckToPublish } from "@/lib/session";
import { hasContact } from "@/lib/contact";
import { RequestForm } from "@/components/request-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Look for a place · SimbaCasa" };

export default async function NewRequestPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/requests/new");
  if (!isMember(user)) redirect("/join");
  // Hosts reply in chat, so the handle comes first — same as posting a place.
  if (!hasContact(user)) redirect("/profile?next=/requests/new");
  // Publishing an offer or a search needs an ID an admin has checked.
  if (needsIdCheckToPublish(user)) redirect("/verify?next=/requests/new");

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-10 sm:pt-10">
      <div>
        <RequestForm />
      </div>
    </div>
  );
}
