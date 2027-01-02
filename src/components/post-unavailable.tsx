import Link from "next/link";
import type { SharedPostKind } from "@/lib/shared-posts";

/** For any link to a post this person can't open. It doesn't say why, so it gives nothing away about the post. */
export function PostUnavailable({ kind }: { kind: SharedPostKind }) {
  const offers = kind === "offer";
  return <div className="mx-auto max-w-md space-y-4 px-4 py-6 text-center sm:py-10">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/brand/sharing/post-gone.png" width={810} height={540} alt="" className="block h-auto w-full" />
    <h1 className="v6-h1">This post is no&nbsp;longer available.</h1>
    <p>It may have been taken, found or taken down.</p>
    <Link href={offers ? "/explore" : "/explore?tab=people"} className="btn btn-primary">{offers ? "Explore home offers" : "Explore home seekers"}</Link>
  </div>;
}
