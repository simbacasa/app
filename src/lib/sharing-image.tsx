/* eslint-disable @next/next/no-img-element */
import { postCategoryColour } from "./post-category-colours";
import { illustratedOfferLabel } from "./sharing-illustration";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { publicAsset } from "./sharing-artwork";
import { drawSharingScene, sceneLayout } from "./sharing-scene";
import { sharingFormats, sharingSentence, type SharingFormat, type SharingSky } from "./sharing-paths";
import type { SharedPost, SharedPostKind } from "./shared-posts";

export const sharingHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const fonts = (["fraunces", "inter"] as const).map(name => ({
  name,
  load: () => readFile(join(process.cwd(), "src/lib/membership-pdf-assets", `${name}.ttf`)),
}));
const cream = "#faf4e9";
const ink = postCategoryColour.ink;
const portraitBackground = "#e8ddc7";

type Frame = { width: number; height: number };

/** The home fills its space, cropped like our own cards around the point its owner chose. */
async function fillFrame(source: Buffer, frame: Frame, framing?: SharedPost["framing"]) {
  const image = sharp(source, { limitInputPixels: 24_000_000 }).autoOrient();
  const size = (await image.metadata()).autoOrient;
  const ratio = frame.width / frame.height;
  const crop = { width: Math.min(size.width, Math.max(1, Math.round(size.height * ratio))), height: Math.min(size.height, Math.max(1, Math.round(size.width / ratio))) };
  const offset = (space: number, position = 50) => Math.round(space * (Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 50) / 100);
  return image.extract({ left: offset(size.width - crop.width, framing?.x), top: offset(size.height - crop.height, framing?.y), ...crop })
    .resize({ ...frame, fit: "fill" }).flatten({ background: cream }).jpeg({ quality: 90 }).toBuffer();
}

/** Our illustrations end in a torn edge, which looks broken inside a frame. */
async function withoutRoughEdges(source: Buffer) {
  const { width, height } = await sharp(source).metadata();
  const edge = Math.round(Math.min(width, height) * 0.05);
  return sharp(source).extract({ left: edge, top: edge, width: width - 2 * edge, height: height - 2 * edge }).png().toBuffer();
}

/** A member's own picture stays whole. */
const fitFrame = (source: Buffer, frame: Frame) => sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
  .resize({ ...frame, fit: "contain", background: portraitBackground }).flatten({ background: portraitBackground }).jpeg({ quality: 90 }).toBuffer();

const picture = (bytes: Buffer) => `data:image/png;base64,${bytes.toString("base64")}`;

export async function renderSharingImage({ kind, format, sky, post, source, treatment }: {
  kind: SharedPostKind; format: SharingFormat; sky: SharingSky; post: SharedPost;
  source: Buffer; treatment: "cover" | "illustration" | "fallback" | "portrait";
}) {
  const size = sharingFormats[format];
  const wide = format === "landscape";
  const story = format === "story";
  const plain = sky === "plain";
  const dates = post.dates.split(" · ");
  const periodsShown = wide ? 1 : 3;
  const when = dates.length > periodsShown && !post.dates.includes("Open-ended")
    ? [...dates.slice(0, periodsShown), `+${dates.length - periodsShown} more`] : dates;
  // Only what anyone may know. The price and all other details wait behind the link or in a message.
  const [before, after] = sharingSentence[kind];
  const citySize = wide ? (post.city.length > 13 ? 46 : post.city.length > 8 ? 58 : 72) : Math.min(116, Math.max(56, Math.floor(980 / (post.city.length * 0.56))));
  const cityLines = Math.ceil(post.city.length * citySize * 0.53 / (wide ? 344 : 980));
  // The dates stay on one line where they can. A letter is about 0.55 of the size wide.
  const whenWidth = when.join(" · ").length * 0.55;
  const whenSize = Math.min(38, Math.max(30, Math.floor(980 / whenWidth)));
  const whenLines = Math.ceil(whenWidth * whenSize / 980);
  const textEnd = wide ? 0 : (story ? 250 : 40) + 68 + cityLines * citySize * 1.05 + (after ? 68 : 0) + 30 + whenLines * 50;
  // Said on the paper around the picture, never on the picture itself.
  const caption = treatment === "fallback" ? illustratedOfferLabel : null;
  const layout = sceneLayout(format, textEnd, Boolean(caption), plain);
  const frame = { width: layout.picture.width * layout.pixel, height: layout.picture.height * layout.pixel };
  const wordmarkWidth = wide ? 300 : story ? 420 : 270;
  const [fontData, brand, scene] = await Promise.all([
    Promise.all(fonts.map(async ({ name, load }) => ({ name, data: await load() }))),
    publicAsset("/brand/simbacasa-golden-brush.webp").then(bytes => sharp(bytes).resize(wordmarkWidth * 2).png().toBuffer()),
    (treatment === "portrait" ? fitFrame(source, frame)
      : treatment === "cover" ? fillFrame(source, frame, post.framing)
      : withoutRoughEdges(source).then(illustration => fillFrame(illustration, frame)))
      .then(artwork => drawSharingScene(sky, post, layout, artwork)),
  ]);
  const wordmark = <img alt="" src={picture(brand)} width={wordmarkWidth} height={Math.round(wordmarkWidth / 3)} />;
  const sentence = <div style={{ display: "flex", flexDirection: "column", fontFamily: "fraunces", fontSize: wide ? 37 : story ? 60 : 52, lineHeight: 1.12 }}>
    <div>{before}</div>
    <div style={{ fontSize: citySize, lineHeight: 1.05, overflowWrap: "break-word" }}>{post.city}</div>
    {after && <div>{after}</div>}
  </div>;

  const text = format === "page" ? null : wide
    ? <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 836, top: 24, ...(plain ? { bottom: 24, justifyContent: "center" } : {}), width: 344, gap: plain ? 28 : 16 }}>
      {wordmark}
      {sentence}
      <div style={{ display: "flex", flexDirection: "column", fontSize: 29, lineHeight: 1.2 }}>{when.map(part => <div key={part}>{part}</div>)}</div>
    </div>
    : <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: 50, right: 50, top: story ? 250 : 40, gap: 18 }}>
      {!story && <div style={{ display: "flex", position: "absolute", right: 0, top: -12 }}>{wordmark}</div>}
      {sentence}
      <div style={{ display: "flex", flexDirection: "column", fontSize: whenSize, lineHeight: "50px" }}>
        <div>{when.join(" · ")}</div>
      </div>
    </div>;

  const design = <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", color: ink, fontFamily: "inter" }}>
    {/* The scene holds the approved artwork or the stored photo, never a remote URL. */}
    <img alt="" src={picture(scene)} width={size.width} height={size.height} style={{ position: "absolute", left: 0, top: 0 }} />
    {caption && <div style={{ position: "absolute", left: layout.picture.x * layout.pixel, top: (layout.picture.y + layout.picture.height) * layout.pixel + (wide ? 7 : 11), fontSize: wide ? 23 : 27 }}>{caption}</div>}
    {text}
    {story && <div style={{ display: "flex", justifyContent: "center", position: "absolute", left: 0, right: 0, bottom: 76 }}>{wordmark}</div>}
  </div>;

  const response = new ImageResponse(design, { ...size, fonts: fontData, headers: sharingHeaders });
  const png = await response.arrayBuffer();
  // WhatsApp wants link preview pictures under 600 KB, which a PNG can exceed. The others load faster on a phone too.
  const jpeg = await sharp(Buffer.from(png)).jpeg({ quality: wide ? 82 : 90, chromaSubsampling: "4:4:4" }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { ...sharingHeaders, "Content-Type": "image/jpeg" } });
}
