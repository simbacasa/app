import Link from "next/link";
import { EmptyBoardScene } from "@/components/empty-board-scene";
import { PreviewContactRow } from "@/components/member-contact-row";
import { RemovedPost, TakeOffList, SavedList, SavedPosts } from "@/components/saved-posts";
import styles from "@/components/saved-posts.module.css";
import { BackLink } from "@/components/v6/back-link";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { WhosHome } from "@/components/whos-home";
import type { User } from "@/db/schema";
import { homeGalleries } from "@/lib/explore";
import { exploreHref } from "@/lib/explore-href";
import { savedPostsHref } from "@/lib/saved-post-key";
import { loadSavedPosts } from "@/lib/saved-posts";
import { hostsForListings } from "@/lib/search";
import { swapListingIds } from "@/lib/swap";
import { ExploreHeading, ExploreTabs } from "./heading";
import { ExploreResults, ExploreUpdates } from "./updates";

const awayNote = (post: string) => <div className="space-y-1">
  <p className={styles.note}><b>Not available right now</b>It comes back here by itself when it’s online again.</p>
  <TakeOffList post={post} />
</div>;

/** The member's own list. The other tabs keep their filters: `from` is the one it was opened from. */
export async function SavedOnExplore({ viewer, raw }: { viewer: User; raw: Record<string, string | string[] | undefined> }) {
  const locale = raw.lang === "de" ? "de" : "en";
  const posts = await loadSavedPosts(viewer.id);
  const homeIds = posts.flatMap(post => "home" in post ? post.home.id : []);
  const [hosts, galleries, swaps] = await Promise.all([hostsForListings(homeIds), homeGalleries(homeIds), swapListingIds(homeIds)]);

  function card(post: typeof posts[number]) {
    if (post.state === "removed") return <RemovedPost post={post.key} offer={post.kind === "offer"} />;
    const away = post.state === "away";
    const content = "home" in post
      ? <HomeRow home={{ ...post.home, photoKeys: galleries.get(post.home.id) }} locale={locale} previewOnly={away} swap={swaps.has(post.home.id)}
        footer={away ? awayNote(post.key) : <PreviewContactRow compact kind="offer" listingId={post.home.id} member={hosts.get(post.home.id)} viewer={viewer} locale={locale} />} />
      : <PersonRow request={post.search.request} member={post.search.member} viewer={viewer} locale={locale} previewOnly={away} match={away && awayNote(post.key)} />;
    return away ? <div className={styles.away}>{content}</div> : content;
  }
  const section = (id: "homes" | "people", title: string, kind: "offer" | "search", none: string) =>
    ({ id, title, none, posts: posts.filter(post => post.kind === kind).map(post => ({ post: post.key, card: card(post) })) });

  const other = (tab: "homes" | "people") => {
    const { from, list: _list, ...kept } = raw;
    // The other tab counts money and dates its own way, so it starts without them, as when switching directly.
    return exploreHref(tab, (from === "people") === (tab === "people") ? kept
      : { ...kept, sort: undefined, mine: undefined, offer: undefined, budgetUnit: undefined, maxPrice: undefined });
  };

  return <ExploreUpdates>
    <SavedPosts list saved={posts.map(post => post.key)} away={posts.flatMap(post => post.state === "away" ? post.key : [])}>
      <div className="explore-paper min-h-full">
        <div className="mx-auto max-w-6xl px-4 pb-10 md:px-5 lg:px-6">
          <BackLink href="/">{locale === "de" ? "Zurück" : "Back"}</BackLink>
          <ExploreHeading />
          <div className="explore-toolbar">
            <ExploreTabs current="saved" de={locale === "de"} hrefs={{ homes: other("homes"), people: other("people"), saved: savedPostsHref }} />
          </div>
          <ExploreResults locale={locale}>
            <SavedList sections={[
              section("homes", "Homes", "offer", "No homes saved yet. Tap the floppy disk on one you like."),
              section("people", "Home Seekers", "search", "No home seekers saved yet. Open a post you like and tap the floppy disk there."),
            ]} empty={<NothingSaved />} />
          </ExploreResults>
        </div>
        <WhosHome />
      </div>
    </SavedPosts>
  </ExploreUpdates>;
}

function NothingSaved() {
  return <section className="mt-5 max-w-md">
    <EmptyBoardScene />
    <h2 className="explore-lit v6-h2 mt-4 text-petrol">Nothing saved yet.</h2>
    <p className="mt-2">Found a home you like, or someone who’d fit yours? Tap the floppy disk on the post and it waits for you here. Only you can see your list.</p>
    <Link href="/explore" className="btn btn-primary mt-4">Explore homes</Link>
  </section>;
}
