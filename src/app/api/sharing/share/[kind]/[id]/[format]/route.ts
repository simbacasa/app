import { illustratedOfferArtwork } from "@/lib/sharing-illustration";
import { onboardingReady } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { personalArtworkOptions, publicAsset, readPersonalArtwork, readSharedCover, sharingIllustration } from "@/lib/sharing-artwork";
import { renderSharingImage, sharingHeaders } from "@/lib/sharing-image";
import { sharingDesign, sharingFormats, sharingSky, type SharingFormat, type SharingSky } from "@/lib/sharing-paths";
import { unstable_cache } from "next/cache";
import { activeSharedPostOwner, loadSharedPost, parseSharedPostKind, sharedCoverKey, type SharedPost, type SharedPostKind } from "@/lib/shared-posts";

type Context = { params: Promise<{ kind: string; id: string; format: string }> };
const unavailable = () => new Response(null, { status: 404, headers: sharingHeaders });

async function readParams(context: Context) {
  const { kind: value, id: rawId, format } = await context.params;
  const kind = parseSharedPostKind(value);
  const id = Number(rawId);
  return kind && /^\d+$/.test(rawId) && id > 0 && id <= 2_147_483_647 ? { kind, id, format } : null;
}

export async function GET(request: Request, context: Context) {
  const params = await readParams(context);
  if (!params) return unavailable();
  const { kind, id, format } = params;
  if (format === "options") {
    const viewer = await currentUser();
    if (kind !== "search" || !viewer || !onboardingReady(viewer) || viewer.id !== await activeSharedPostOwner(kind, id)) {
      return unavailable();
    }
    return Response.json(personalArtworkOptions(viewer.image), { headers: sharingHeaders });
  }
  if (!Object.hasOwn(sharingFormats, format)) return unavailable();
  const imageFormat = format as SharingFormat;
  const sky = sharingSky(new URL(request.url).searchParams.get("sky"), kind);
  const post = await loadSharedPost(kind, id);
  if (!post) return unavailable();
  if (imageFormat !== "landscape") return draw(kind, id, imageFormat, sky, post);
  // Chat apps give up quickly, so the link preview is kept ready. The post was checked above,
  // so a link that was turned off stops at once.
  try {
    const jpeg = await linkPreview(kind, id, sky, post, post.cover && await sharedCoverKey(id), sharingDesign);
    return new Response(Buffer.from(jpeg, "base64"), { headers: { ...sharingHeaders, "Content-Type": "image/jpeg" } });
  } catch {
    // The photo couldn't be read just now. Show the illustration, but don't keep it.
    return draw(kind, id, imageFormat, sky, post);
  }
}

// The cover key and design aren't read. They make a new photo or design a new picture.
const linkPreview = unstable_cache(async (kind: SharedPostKind, id: number, sky: SharingSky, post: SharedPost, _cover: string | null, _design: number) =>
  Buffer.from(await (await draw(kind, id, "landscape", sky, post, true)).arrayBuffer()).toString("base64"), ["link-preview"], { revalidate: 86_400 });

async function draw(kind: SharedPostKind, id: number, imageFormat: SharingFormat, sky: SharingSky, post: SharedPost, needsCover = false) {
  if (kind === "offer" && post.cover) {
    try {
      const source = await readSharedCover(id);
      if (source) return await renderSharingImage({ kind, format: imageFormat, sky, post, source, treatment: "cover" });
      if (needsCover) throw new Error("Cover unavailable");
    } catch (error) {
      if (needsCover) throw error;
      // Unavailable storage or an undecodable cover gets the labelled illustration.
    }
  }
  const source = await publicAsset(kind === "search" ? sharingIllustration(post) : illustratedOfferArtwork(post.city, post.country));
  return renderSharingImage({ kind, format: imageFormat, sky, post, source, treatment: kind === "offer" ? "fallback" : "illustration" });
}

export async function POST(request: Request, context: Context) {
  const params = await readParams(context);
  if (!params || params.kind !== "search" || (params.format !== "portrait" && params.format !== "story")
    || request.headers.get("sec-fetch-site") === "cross-site") return unavailable();
  const { id, kind, format } = params;
  const viewer = await currentUser();
  if (!viewer?.image || !onboardingReady(viewer) || viewer.id !== await activeSharedPostOwner(kind, id)) return unavailable();

  const selection = request.headers.get("x-sharing-artwork");
  if (selection !== "photo" && selection !== "lion") return unavailable();
  try {
    const [post, source] = await Promise.all([loadSharedPost(kind, id), readPersonalArtwork(viewer.image, selection)]);
    if (!post || !source) return unavailable();
    return await renderSharingImage({ kind, format, sky: sharingSky(new URL(request.url).searchParams.get("sky"), kind), post, source, treatment: "portrait" });
  } catch {
    return unavailable();
  }
}
