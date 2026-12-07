import { PostChooser } from "@/components/v6/post-chooser";

export const metadata = { title: "Post · SimbaCasa" };

/**
 * Offers and searches are about half and half in the group, so "Post" asks
 * which one rather than favouring either. Stage 1 of 3; the gates (sign-in,
 * membership, Telegram handle, ID check) stay on /new and /requests/new.
 */
export default function PostPage() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-4 pb-10 sm:pt-10">
      <PostChooser />
    </div>
  );
}
