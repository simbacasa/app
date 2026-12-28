import Link from "next/link";
import type { SharedPostKind } from "@/lib/shared-posts";

/** For any link to a post this person can't open. It doesn't say why, so it gives nothing away about the post. */
export function PostUnavailable({ kind }: { kind: SharedPostKind }) {
  const offers = kind === "offer";
  return <div className="mx-auto max-w-3xl space-y-3 px-4 py-8">
    <h1 className="v6-h1">This post is no longer available.</h1>
    <p>It may have been taken, found or taken down.</p>
    <Link href={offers ? "/explore" : "/explore?tab=people"} className="btn btn-secondary">{offers ? "Explore home offers" : "Explore home seekers"}</Link>
  </div>;
}
