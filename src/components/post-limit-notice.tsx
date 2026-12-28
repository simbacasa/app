import { Notification } from "@/components/v6/notification";
import type { PublishingKind } from "@/lib/publishing-types";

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
    <p className="mt-2">In My Posts, you can delete a post under Edit post or pause one with no end date.</p>
    <button type="button" className="btn btn-secondary mt-3" onClick={onManagePosts}>Manage my posts</button>
  </>;
}
