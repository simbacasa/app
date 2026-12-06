import { PostKind } from "@/components/post-kind";
import { redirect } from "next/navigation";
import { currentUser, isMember, isIdVerified } from "@/lib/session";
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
  if (!isIdVerified(user)) redirect("/verify?next=/requests/new");

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {/* Same header for both sides: neither kind of post ranks higher. */}
      <PostKind kind="search" />
      <h1 className="v3-title mt-3 text-[clamp(2rem,1.6rem+1.6vw,2.75rem)]">Look for a home.</h1>
      <p className="mt-2 max-w-prose text-[0.9375rem] text-ink-muted">
        Say what you need. We'll show you the places that fit right away, and
        hosts can see your profile when they reach out.
      </p>
      <div className="mt-8">
        <RequestForm />
      </div>
    </div>
  );
}
