import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { swapOnlyCopy } from "@/lib/accommodation-cost";
import { PostUnavailable } from "@/components/post-unavailable";
import { RequestPostInvitation } from "@/components/request-post-invitation";
import { sharingImagePath, sharingFormats, sharingSentence, sharingSky } from "@/lib/sharing-paths";
import { currentUser } from "@/lib/session";
import { isTelegramConfigured } from "@/lib/env";
import { needsApplicationInvitation, onboardingReady } from "@/lib/onboarding-progress";
import { ownInvitationRequest } from "@/lib/shared-invitation-requests";
import { telegramCommunityStatus } from "@/lib/telegram-community";
import { normaliseTelegramUsername } from "@/lib/telegram-username";
import { loadSharedPost, memberPostPath, parseSharedPostKind, sharedPostPath } from "@/lib/shared-posts";

export const dynamic = "force-dynamic";
const brand = "/brand/simbacasa-social-v2.png";
type Props = { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ sky?: string | string[]; ask?: string | string[] }> };

async function readParams(params: Props["params"]) {
  const plain = await params;
  const kind = parseSharedPostKind(plain.kind);
  const id = Number(plain.id);
  if (!kind || !Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) notFound();
  return { kind, id };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { kind, id } = await readParams(params);
  const post = await loadSharedPost(kind, id);
  const title = post ? [sharingSentence[kind][0], post.city, sharingSentence[kind][1]].filter(Boolean).join(" ") : "This post is no longer available";
  // In a chat the picture says it all, so only our name stands below it. Without any description, apps don't look for one.
  const caption = { title: post ? "SimbaCasa" : title, description: "" };
  const base = new URL(process.env.BETTER_AUTH_URL || "http://localhost:4000");
  const image = new URL(post ? sharingImagePath(sharedPostPath(kind, id), "landscape", sharingSky((await searchParams).sky), post.version) : brand, base);
  // No og:url: a shared link carries its own ?v=, and chat apps would look up the old address instead.
  return {
    title: `${title} · SimbaCasa`, description: null, robots: { index: false, follow: false }, referrer: "no-referrer",
    openGraph: { type: "website", siteName: "SimbaCasa", ...caption, images: [{ url: image, ...(post ? { ...sharingFormats.landscape, type: "image/jpeg" } : {}), alt: title }] },
    twitter: { card: "summary_large_image", ...caption, images: [image] },
  };
}

export default async function SharedPostPage({ params, searchParams }: Props) {
  const { kind, id } = await readParams(params);
  const viewer = await currentUser();
  const memberHref = memberPostPath(kind, id);
  // Members, and the owner too, go straight to the full post.
  if (viewer && onboardingReady(viewer)) redirect(memberHref);
  const post = await loadSharedPost(kind, id);
  if (!post) return <PostUnavailable kind={kind} />;

  const { sky, ask } = await searchParams;
  // Signed in with Telegram but not invited yet, and not in our group either, which would be enough to apply.
  const outsider = viewer?.telegramId && !viewer.isBanned && needsApplicationInvitation(viewer) && await telegramCommunityStatus(viewer) !== "member" ? viewer : null;
  const asked = outsider && await ownInvitationRequest(outsider.id, kind, id);
  const returned = ask === "1" ? "signed-in" as const : ask === "failed" ? "failed" as const : undefined;
  const offers = kind === "offer";
  const [before, after] = sharingSentence[kind];
  const { width, height } = sharingFormats.page;
  const area = offers && post.place !== post.city ? post.place.slice(post.city.length + 3) : null;
  return <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
    <article className="grid items-center gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-10">
      {/* Served directly, so Next's image cache cannot keep a withdrawn photo. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={sharingImagePath(sharedPostPath(kind, id), "page", sharingSky(sky), post.version)} width={width} height={height}
        alt={post.cover ? "Photo of the home" : "SimbaCasa illustration of a home"} className="block h-auto w-full" />
      <div className="min-w-0 space-y-5">
        <h1 className="v6-h1 break-words">
          {before} <span className="block text-[1.7em] leading-none">{post.city}</span> {after}
        </h1>
        <div className="space-y-1">
          <p className="text-lg">{post.dates}</p>
          <p className="text-ink-muted">{[post.type, area, post.people, post.swapOnly ? !post.dates.startsWith(swapOnlyCopy.en) && swapOnlyCopy.en : post.swap && "Open to a home swap"].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="space-y-3">
          {asked === "invited" ? <>
            <p>You’re invited! Apply to join and you’ll see the full post once you’re a member.</p>
            <Link href="/join" className="btn btn-primary">Apply to join</Link>
          </> : asked ? <>
            <p>We’ve passed on your request. If the member invites you, you’ll see it here.</p>
          </> : outsider ? <>
            <p>{offers ? "Members see the price and all the details. Ask the person who shared this home to invite you." : "Members see all the details. Ask the person behind this post to invite you."}</p>
            <RequestPostInvitation kind={kind} postId={id} telegram returned={returned}
              asking={{ name: outsider.name?.trim() || "a Telegram member", handle: normaliseTelegramUsername(outsider.telegramHandle) }} />
          </> : viewer ? <>
            <p>Finish joining to see the full post.</p>
            <Link href={memberHref} className="btn btn-primary">Continue</Link>
          </> : <>
            <p>{offers ? "Members see the price and all the details. Not a member yet? Ask the person who shared this home." : "Members see all the details. Not a member yet? Ask the person behind this post."}</p>
            <RequestPostInvitation kind={kind} postId={id} telegram={isTelegramConfigured()} returned={returned} />
            <p className="text-sm">Already a member? <Link href={`/sign-in?${new URLSearchParams({ next: memberHref })}`} className="v6-link inline-flex min-h-11 items-center">Sign in</Link></p>
          </>}
        </div>
      </div>
    </article>
  </main>;
}
