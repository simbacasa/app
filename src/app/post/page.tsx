import { PostChooser } from "@/components/v6/post-chooser";
import { getDb } from "@/db";
import { currentUser } from "@/lib/session";
import { countActiveOffers, countActiveSearches } from "@/lib/post-limits";
import { MAX_ACTIVE_LISTINGS } from "@/lib/listing-rules";
import { MAX_ACTIVE_SEARCHES } from "@/lib/request-rules";

export const dynamic = "force-dynamic";

export const metadata = { title: "Post · SimbaCasa" };

/**
 * Offers and searches are about half and half in the group, so "Post" asks
 * which one rather than favouring either. Stage 1 of 3; the gates (sign-in,
 * membership, Telegram handle, ID check) stay on /new and /requests/new.
 */
export default async function PostPage() {
  const user = await currentUser();
  // Offers and searches count separately; say up front which one is full.
  const full = user ? {
    offer: await countActiveOffers(getDb(), user.id) >= MAX_ACTIVE_LISTINGS,
    search: await countActiveSearches(getDb(), user.id) >= MAX_ACTIVE_SEARCHES,
  } : undefined;
  return (
    <div className="mx-auto max-w-xl px-5 pt-4 pb-10 sm:pt-10">
      <PostChooser full={full} />
    </div>
  );
}
