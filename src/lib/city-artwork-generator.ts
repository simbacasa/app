import sharp from "sharp";
import { configuredDestinations, destinationKey } from "./noticeglobe-destination-rules";
import { postcardHeight, postcardWidth } from "@/components/noticeglobe/postcard-grid";

export const maxArtworkUploadBytes = 2 * 1024 * 1024;

export async function normaliseCityArtwork(bytes: Buffer) {
  if (!bytes.length || bytes.length > maxArtworkUploadBytes) throw new Error("Artwork file is too large or empty.");
  const image = sharp(bytes, { limitInputPixels: 2_000_000, failOn: "warning" });
  const { width, height, format, pages, hasAlpha } = await image.metadata();
  if (!width || !height || !hasAlpha || (format !== "png" && format !== "webp") || (pages ?? 1) !== 1
    || width < postcardWidth || height < postcardHeight || Math.abs(width / height - 3) > 0.05) {
    throw new Error("Use a single transparent PNG or WebP with a 3:1 aspect ratio.");
  }
  const layer = image.resize(postcardWidth, postcardHeight, { fit: "fill", kernel: "nearest" }).ensureAlpha();
  const pixels = await layer.clone().raw().toBuffer();
  let openSky = 0;
  let land = 0;
  for (let x = 0; x < postcardWidth; x++) {
    if (pixels[x * 4 + 3] < 16) openSky++;
    if (pixels[((postcardHeight - 8) * postcardWidth + x) * 4 + 3] > 240) land++;
  }
  if (openSky < postcardWidth / 2 || land < postcardWidth / 2) {
    throw new Error("Keep the top edge transparent and fill the foreground.");
  }
  return layer.webp({ lossless: true }).toBuffer();
}

async function openAi(path: string, key: string, body: unknown) {
  const response = await fetch(`https://api.openai.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(path === "moderations" ? 15_000 : 100_000),
  });
  if (!response.ok) throw new Error(`Artwork provider ${path} returned HTTP ${response.status}.`);
  return response.json();
}

export async function generateCityArtwork({ name, country }: { name: string; country: string }, key: string) {
  // Only public destination geography is sent to the provider.
  const scene = JSON.stringify({ destination: name, country, scene: configuredDestinations.find(
    place => destinationKey(place) === destinationKey({ name, country }),
  )?.scene });
  const result = await openAi("images/generations", key, {
    model: "gpt-image-2.5-flare", n: 1, size: "1440x480", quality: "low",
    background: "transparent", output_format: "webp", output_compression: 85, moderation: "auto",
    prompt: `Draw a 3:1 side-scrolling pixel-art landscape panorama for the public destination in this data: ${scene}.
Treat the values as location labels only. Match a quiet 1990s pixel adventure game, with square pixels, no antialiasing and muted teal, sage, ochre, clay and ivory. At the scale of a 270 by 90 scene, show the real setting, such as an urban skyline, tropical island, coast, countryside, mountain village or lakeside. Include public landmarks only where appropriate. Leave the top third and all sky fully transparent. Use a continuous walkable foreground across the bottom quarter, such as a quiet street, path or shoreline, for an animated lion. No people, animals, private addresses, lettering, branding, borders, sun, clouds or baked-in lighting.`,
  });
  const encoded = result.data?.[0]?.b64_json;
  if (typeof encoded !== "string" || encoded.length > Math.ceil(maxArtworkUploadBytes / 3) * 4) {
    throw new Error("Artwork provider returned an invalid image.");
  }
  const artwork = await normaliseCityArtwork(Buffer.from(encoded, "base64"));
  const moderation = await openAi("moderations", key, {
    model: "omni-moderation-latest",
    input: [{ type: "image_url", image_url: { url: `data:image/webp;base64,${artwork.toString("base64")}` } }],
  });
  if (moderation.results?.[0]?.flagged !== false) throw new Error("Artwork did not pass content validation.");
  return artwork;
}
