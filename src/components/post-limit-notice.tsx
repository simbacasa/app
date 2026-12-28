import Link from "next/link";
import { MyPostsLink } from "@/components/my-posts-back";
import { Notification } from "@/components/v6/notification";
import { HOME_IN_CITY_ALREADY, TOO_MANY_LISTINGS } from "@/lib/listing-rules";
import type { PublishingKind } from "@/lib/publishing-types";
import { TOO_MANY_SEARCHES } from "@/lib/request-rules";

const posts = { offer: "homes", search: "searches" } as const;

/** Shown when a new post or draft opens and the member already has two of that kind online. */
export function PostLimitNotice({ kind }: { kind: PublishingKind }) {
  return <Notification className="mb-4" announce="off" title={`You already have two ${posts[kind]} online.`}>
    You can write this one as a draft and publish it once you’ve taken one offline.
  </Notification>;
}

/** Shown when publishing is refused for the limit. The draft has been saved by then. */
export function PostLimitHelp({ kind, onManagePosts }: { kind: PublishingKind; onManagePosts: () => void }) {
  return <>
    <p>Your draft is saved. To publish it, take one of your two {posts[kind]} offline first.</p>
    <p className="mt-2">You can pause one in My Posts and put it back up when there’s room.</p>
    <button type="button" className="btn btn-secondary mt-3" onClick={onManagePosts}>Manage my posts</button>
  </>;
}

export type PutBackFailure = { error: string; needsPublishingMembership?: boolean };

/** Shown when a paused or closed post can't go back online. */
export function PutBackRefusal({ kind, failure, linkToPosts = false, className }: {
  kind: PublishingKind; failure: PutBackFailure; linkToPosts?: boolean; className?: string;
}) {
  if (failure.needsPublishingMembership) {
    return <Notification tone="action" announce="assertive" className={className} title="Publishing needs a membership">
      <p>Your post stays saved here. You can put it back up once you have a membership.</p>
      <Link href="/membership" className="btn btn-secondary mt-3">View annual membership</Link>
    </Notification>;
  }
  if (failure.error === TOO_MANY_LISTINGS || failure.error === TOO_MANY_SEARCHES) {
    return <Notification tone="error" className={className} title={`You already have two ${posts[kind]} online.`}>
      <p>To put this one back up, pause one of your two {posts[kind]} first.</p>
      {linkToPosts && <MyPostsLink className="btn btn-secondary mt-3">Manage my posts</MyPostsLink>}
    </Notification>;
  }
  if (failure.error === HOME_IN_CITY_ALREADY) {
    return <Notification tone="error" className={className} title="You already have a home online in this city.">
      <p>To put this one back up, pause the other one first.</p>
      {linkToPosts && <MyPostsLink className="btn btn-secondary mt-3">Manage my posts</MyPostsLink>}
    </Notification>;
  }
  return <Notification tone="error" className={className}>{failure.error}</Notification>;
}
