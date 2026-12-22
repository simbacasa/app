import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RequestPostInvitation, SharePost } from "@/components/post-sharing";
import { sharingIllustration } from "@/lib/sharing-artwork";
import { sharingImagePath, sharingFormats } from "@/lib/sharing-paths";
import { currentUser } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { loadSharedPost, memberPostPath, parseSharedPostKind, sharedPostPath } from "@/lib/shared-posts";

export const dynamic = "force-dynamic";
const brand = "/brand/simbacasa-social-v2.png";
type Props = { params: Promise<{ kind: string; id: string }> };

async function read(params: Props["params"]) {
  const plain = await params;
  const kind = parseSharedPostKind(plain.kind);
  const id = Number(plain.id);
  if (!kind || !Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  return { kind, id, post: await loadSharedPost(kind, id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { post, kind, id } = await read(params);
  const title = post ? post.title : "This post is no longer available";
  const description = post ? [post.place, post.dates, post.duration, post.price, post.qualification].filter(Boolean).join(" · ") : undefined;
  const base = new URL(process.env.BETTER_AUTH_URL || "http://localhost:4000");
  const url = new URL(sharedPostPath(kind, id), base);
  const image = new URL(post ? sharingImagePath(sharedPostPath(kind, id), "landscape", post.version) : brand, base);
  return {
    title: `${title} · SimbaCasa`, description, robots: { index: false, follow: false }, referrer: "no-referrer",
    openGraph: { type: "website", title, description, url, images: [{ url: image, ...(post ? sharingFormats.landscape : {}), alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SharedPostPage({ params }: Props) {
  const { kind, id, post } = await read(params);
  const offers = kind === "offer";
  if (!post) return <main className="mx-auto max-w-3xl space-y-3 px-4 py-8">
    <h1 className="v6-h1">This post is no longer available.</h1>
    <p>It may have been taken, found or taken down.</p>
    <Link href={offers ? "/explore" : "/explore?tab=people"} className="btn btn-secondary" data-post-accent={offers ? "offer" : "search"}>{offers ? "Explore home offers" : "Explore home seekers"}</Link>
  </main>;

  const viewer = await currentUser();
  const memberHref = memberPostPath(kind, id);
  const canOpen = viewer && onboardingReady(viewer);
  return <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
    <article className="grid items-start gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="bg-paper p-2">
        {/* Public cover is deliberately served directly so Next's image cache cannot keep a withdrawn cover. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {offers && !post.cover ? <IllustratedHomeOffer city={post.city} country={post.country} /> : <img src={post.cover ?? sharingIllustration(post)} alt={post.cover ? "Cover photograph of the home" : "SimbaCasa home illustration"} className="block aspect-[4/3] w-full object-contain" />}
      </div>
      <div className="min-w-0 space-y-3">
        <h1 className="v6-h1 break-words">{post.title}</h1>
        {offers && <p className="text-ink-muted">{post.place}</p>}
        <div className="post-category-rule space-y-1 bg-paper p-4" data-post-accent={offers ? "offer" : "search"}>
          {post.price && <p className="v6-h2 monetary-amount">{post.price}</p>}
          {post.qualification && <p className="text-sm text-ink-muted">{post.qualification}</p>}
          <p>{[post.type, post.people].filter(Boolean).join(" · ")}</p>
          <p>{post.dates}</p>
          {post.duration && <p>{post.duration}</p>}
          {post.swap && <p>Open to a home swap</p>}
        </div>
        <SharePost path={sharedPostPath(kind, id)} title={post.title} detail={post.place} />
        <aside className="space-y-3 bg-petrol-tint p-4">
          <h2 className="v6-h2">{offers ? "Interested in this home?" : "Have a home to share?"}</h2>
          <div className="flex flex-wrap gap-2">
            {canOpen ? <Link href={memberHref} className="btn btn-primary" data-post-accent={offers ? "offer" : "search"}>View full post</Link>
              : <><Link href={`/sign-in?${new URLSearchParams({ next: memberHref })}`} className="btn btn-primary">Sign in</Link>
                <RequestPostInvitation kind={kind} postId={id} /></>}
          </div>
        </aside>
      </div>
    </article>
  </main>;
}
