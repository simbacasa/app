import { postCategoryColour } from "./post-category-colours";
import { illustratedOfferLabel } from "./sharing-illustration";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { publicAsset } from "./sharing-artwork";
import { sharingFormats, type SharingFormat } from "./sharing-paths";
import type { SharedPost, SharedPostKind } from "./shared-posts";

export const sharingHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

const fonts = (["fraunces", "inter", "vt323"] as const).map(name => ({
  name,
  load: () => readFile(join(process.cwd(), "src/lib/membership-pdf-assets", `${name}.ttf`)),
}));
const cream = "#faf4e9";
const ink = postCategoryColour.ink;
const labelFont = "vt323";

export async function renderSharingImage({ kind, format, post, source, treatment }: {
  kind: SharedPostKind; format: SharingFormat; post: SharedPost;
  source: Buffer; treatment: "cover" | "illustration" | "fallback" | "portrait";
}) {
  const size = sharingFormats[format];
  const wide = format === "landscape";
  const story = format === "story";
  const accent = postCategoryColour[kind];
  const inset = wide ? 36 : 58;
  const wordmarkWidth = wide ? 210 : 250;
  const characters = Array.from(post.title);
  const titleLimit = wide ? 155 : 220;
  const title = characters.length > titleLimit ? `${characters.slice(0, titleLimit - 1).join("").trimEnd()}…` : post.title;
  const titleSize = wide ? (title.length > 95 ? 35 : title.length > 56 ? 40 : 45)
    : story ? (title.length > 85 ? 64 : 77) : (title.length > 85 ? 57 : 67);
  const detail = wide ? 23 : 32;
  const paperFrame = treatment === "cover" || treatment === "portrait";
  const dates = post.dates.split(" · ");
  const periodsShown = wide ? 2 : 4;
  const dateLine = dates.length > periodsShown && !post.dates.includes("Open-ended")
    ? `${dates.slice(0, periodsShown).join(" · ")} · +${dates.length - periodsShown} more`
    : post.dates;
  // The picture's fonts have no “≈”, so an estimated price would look exact.
  const [mainPrice, ...morePrices] = post.price?.replace(/^Up to /, "").replaceAll("≈ ", "~").split(" · ") ?? [];
  const price = mainPrice?.split(" / ");
  const [fontData, brand] = await Promise.all([
    Promise.all(fonts.map(async ({ name, load }) => ({ name, data: await load() }))),
    publicAsset("/brand/simbacasa-golden-brush.webp").then(bytes => sharp(bytes).resize(wordmarkWidth * 2).png().toBuffer()),
  ]);
  const image = sharp(source, { limitInputPixels: 24_000_000 }).autoOrient();
  if (treatment === "cover" && post.framing) {
    const { width, height } = (await image.metadata()).autoOrient;
    const targetRatio = wide ? 1.28 : story ? 1.3 : 1.5;
    const cropWidth = Math.min(width, Math.max(1, Math.round(height * targetRatio)));
    const cropHeight = Math.min(height, Math.max(1, Math.round(width / targetRatio)));
    const offset = (space: number, position: number) => Math.round(space * (Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 50) / 100);
    image.extract({ left: offset(width - cropWidth, post.framing.x), top: offset(height - cropHeight, post.framing.y), width: cropWidth, height: cropHeight });
  }
  const bytes = await image.resize({ width: wide ? 690 : 1060, withoutEnlargement: true }).png().toBuffer();
  const countryNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const country = /^[A-Z]{2}$/.test(post.country) ? countryNames.of(post.country) : undefined;

  const artwork = <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexBasis: 0, minHeight: 0, minWidth: 0,
    backgroundColor: paperFrame ? "#fffaf0" : "#f1e7d8", padding: paperFrame ? (wide ? 9 : 12) : 0 }}>
    {/* Raster inputs supplied from the approved asset pack or storage, never a remote URL. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" src={`data:image/png;base64,${bytes.toString("base64")}`} style={{ width: "100%", flexGrow: 1, flexBasis: 0, minHeight: 0,
      objectFit: treatment === "cover" || (!wide && treatment === "illustration") ? "cover" : "contain", backgroundColor: treatment === "portrait" ? "#e8ddc7" : paperFrame ? "#fffaf0" : "#f1e7d8" }} />
    {treatment === "fallback" && <div style={{ fontFamily: labelFont, fontSize: wide ? 23 : 30, padding: "5px 10px" }}>{illustratedOfferLabel}</div>}
  </div>;

  const information = <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, width: wide ? 460 : "100%", alignSelf: "center", gap: wide ? 6 : 8 }}>
    <div style={{ fontFamily: "fraunces", fontSize: titleSize, lineHeight: 1.08, overflowWrap: "break-word" }}>{title}</div>
    <div style={{ fontFamily: "fraunces", fontSize: wide ? 27 : 36 }}>{[post.city, country].filter(Boolean).join(", ")}</div>
    <div style={{ fontSize: detail }}>{[post.type, kind === "search" ? post.people : null].filter(Boolean).join(" · ")}</div>
    <div style={{ fontSize: detail, lineHeight: 1.2 }}>{dateLine}</div>
    {kind === "search" && post.duration && <div style={{ fontSize: detail }}>{post.duration}</div>}
    {price && <div style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start", gap: 4, padding: "7px 13px", backgroundColor: accent }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8 }}>
        {kind === "search" && <span style={{ fontSize: wide ? 20 : 29 }}>Up to</span>}
        <span style={{ fontFamily: "fraunces", fontSize: wide ? (price[0].length > 12 ? 41 : 49) : story ? 74 : 62, lineHeight: 1.05 }}>{price[0]}</span>
        {price[1] && <span style={{ fontSize: wide ? 21 : 29 }}>/ {price[1]}</span>}
      </div>
      {morePrices.length > 0 && <div style={{ fontSize: wide ? 21 : 29 }}>{morePrices.join(" · ")}</div>}
    </div>}
    {post.qualification && <div style={{ fontSize: wide ? 18 : 24 }}>{post.qualification}</div>}
    {post.swap && <div style={{ fontSize: wide ? 19 : 26 }}>Open to a home swap</div>}
  </div>;

  const response = new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", color: ink, backgroundColor: cream,
      fontFamily: "inter", padding: story ? `230px ${inset}px 255px` : `${wide ? 27 : 45}px ${inset}px`, gap: wide ? 12 : 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={`data:image/png;base64,${brand.toString("base64")}`} width={wordmarkWidth} height={Math.round(wordmarkWidth / 3)} />
        <span style={{ fontFamily: labelFont, fontSize: wide ? 30 : 36, borderTop: `2px solid ${ink}`, padding: "5px 13px", backgroundColor: accent }}>
          {kind === "offer" ? "Home Offer" : "Home Seeker"}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: wide ? "row" : story ? "column-reverse" : "column", flexGrow: 1, flexBasis: 0, minHeight: 0, gap: wide ? 26 : 20 }}>
        {artwork}{information}
      </div>
      <div style={{ display: "flex", justifyContent: "center", flexShrink: 0, paddingTop: 4, paddingBottom: 5, fontFamily: labelFont, fontSize: wide ? 31 : 40 }}>
        simbacasa.com
      </div>
    </div>,
    { ...size, fonts: fontData, headers: sharingHeaders },
  );
  const png = await response.arrayBuffer();
  if (!wide) return new Response(png, response);
  // Link previews use the landscape picture. WhatsApp wants less than 600 KB, which a PNG can exceed.
  const jpeg = await sharp(Buffer.from(png)).jpeg({ quality: 85, chromaSubsampling: "4:4:4" }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { ...sharingHeaders, "Content-Type": "image/jpeg" } });
}
