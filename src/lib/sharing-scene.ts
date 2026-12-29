import sharp, { type Sharp } from "sharp";
import { drawPostcardArtwork } from "@/components/noticeglobe/city-artwork";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { postcardBloom } from "@/components/noticeglobe/featured-art";
import { pathHeight } from "@/components/noticeglobe/postcard-frame";
import { lionCell, postcardHeight, postcardWidth } from "@/components/noticeglobe/postcard-grid";
import { paintPostcardSky } from "@/components/noticeglobe/postcard-sky";
import { localScenery, postcardMonth, postcardSeason, regionalScenery } from "@/components/noticeglobe/postcard-world";
import { isQuietPostcard, paintQuietPostcard } from "@/components/noticeglobe/quiet-postcards";
import { paintResidentialArchitecture } from "@/components/noticeglobe/residential-architecture";
import { mixSkyColour } from "./atmospheric-palette";
import { destinationFor } from "./noticeglobe-destination-rules";
import { publicFeaturedDestinations } from "./noticeglobe-featured";
import { publicAsset } from "./sharing-artwork";
import { sharingSkyColours, type SharingFormat, type SharingSky } from "./sharing-paths";

/** Stands in for the sky while a city is drawn, so that ours can reach higher than a postcard's. */
const openSky = "#ff00ff";

function sheet(width: number, height: number) {
  const data = Buffer.alloc(width * height * 4);
  const box = (x: number, y: number, w: number, h: number, colour: string) => {
    const [left, top, right, bottom] = [x, y, x + w, y + h].map(Math.round);
    const short = colour.length === 4;
    const pixel = colour === openSky ? Buffer.alloc(4)
      : Buffer.from((short ? [...colour.slice(1)].map(digit => digit + digit).join("") : colour.slice(1)).padEnd(8, "f"), "hex");
    for (let row = Math.max(0, top); row < Math.min(height, bottom); row++) {
      for (let column = Math.max(0, left); column < Math.min(width, right); column++) pixel.copy(data, (row * width + column) * 4);
    }
  };
  return { box, data, image: () => sharp(data, { raw: { width, height, channels: 4 } }) };
}

/** Where each city's landmark stands on its postcard. The others have theirs near the middle. */
const landmarks: Record<string, number> = {
  Amsterdam: 185, Auckland: 165, Bali: 185, Berlin: 200, "Cape Town": 90, Copenhagen: 90, Hamburg: 165, Honolulu: 195, Kyoto: 195,
  Lisbon: 195, London: 160, "Los Angeles": 155, Naples: 200, Porto: 190, "Rio de Janeiro": 200, Santiago: 165, Stockholm: 90, Tokyo: 175,
};

/** The post's city as our globe draws it, in today's season there. */
function drawCity(post: { city: string; country: string }, chosen: Exclude<SharingSky, "plain">) {
  // Only the city's name is public, so a town we have no drawing for borrows its climate from the country.
  const country = post.country.toUpperCase();
  const [, , lat, lng] = publicFeaturedDestinations.find(place => place[1] === country) ?? ["", "", 45, 10];
  const place = destinationFor({ name: post.city, country, lat, lng }, new Map(), false);
  const city = cityArtwork(place.name, country, place.lat, place.lng);
  const world = (city.landmark ? localScenery[city.art] : undefined) ?? regionalScenery(country, place.lat);
  const now = new Date();
  const light = ({ sunrise: "morning", day: "day", sunset: "evening" } as const)[chosen];
  const season = postcardSeason(now, city.zone, place.lat, place.lng, world.climate, city.landmark ? city.art : undefined);
  const clear = { upper: openSky, horizon: openSky, cloud: openSky, cloudEdge: openSky };
  const { box, data } = sheet(postcardWidth, postcardHeight);
  if (city.landmark && isQuietPostcard(city.art)) paintQuietPostcard(box, city.art, light, season, true, true, clear);
  else {
    drawPostcardArtwork(box, city.art, light, city.landmark, city.seed, world, season,
      city.landmark ? postcardBloom(city.art, postcardMonth(now, city.zone, place.lng)) : undefined, false, clear);
  }
  if (city.landmark) paintResidentialArchitecture(box, city.art, light, season);
  const [upper, horizon, cloud] = sharingSkyColours[chosen];
  return {
    data, sky: { upper, horizon, cloud, cloudEdge: mixSkyColour(cloud, upper, 0.18) },
    landmark: city.landmark ? landmarks[city.art] ?? 135 : 135,
    art: city.landmark ? city.art : null,
    path: (x: number) => pathHeight(city, x),
  };
}

const border = 6;

/** Where things stand, in drawn pixels. The picture gets the room that the text above it leaves. */
export function sceneLayout(format: SharingFormat, textEnd: number, caption: boolean, plain: boolean) {
  if (format === "landscape") {
    return { width: 400, height: 210, pixel: 3, ground: 0, picture: { x: 14, y: 17, width: 248, height: caption ? 164 : 172 }, captionHeight: caption ? 14 : border };
  }
  if (format === "page") {
    const captionHeight = caption ? 14 : border;
    return { width: 270, height: 260, pixel: 4, ground: 0, picture: { x: 12, y: 24, width: 246, height: (plain ? 230 : 170) - captionHeight }, captionHeight };
  }
  const story = format === "story";
  const pixel = 4;
  const height = story ? 480 : 338;
  const ground = story ? 72 : 0;
  // It hangs in front of the sky and the roofs, and leaves the street free.
  const captionHeight = caption ? 14 : border;
  const bottom = height - ground - (plain ? 6 : story ? 88 : 66) - captionHeight;
  const top = Math.min(bottom - 100, Math.max(Math.ceil(textEnd / pixel) + 16, bottom - (plain ? 246 : 186)));
  return { width: 270, height, pixel, ground, picture: { x: 12, y: top, width: 246, height: bottom - top }, captionHeight };
}

export type SceneLayout = ReturnType<typeof sceneLayout>;

type Sheet = ReturnType<typeof sheet>;

/** The city under the chosen sky. Returns where its lion stands. */
function paintCity(back: Sheet, sky: Exclude<SharingSky, "plain">, post: { city: string; country: string }, { width, height, ground }: SceneLayout) {
  const wide = width > postcardWidth;
  const city = drawCity(post, sky);
  const cityTop = height - ground - postcardHeight;
  paintPostcardSky(back.box, width, height, height - ground - 35, city.sky);
  for (const [x, y] of ground ? [[28, 22], [186, 34], [110, 9]] : []) {
    back.box(x, y, 21, 3, city.sky.cloudEdge);
    back.box(x + 6, y - 3, 11, 3, city.sky.cloud);
  }

  // Beside a wide picture there is only room for the landmark. Past its sides the city is mirrored.
  const shift = wide ? 336 - city.landmark : 0;
  const mirror = (value: number, size: number) => {
    const turn = ((value % (2 * size)) + 2 * size) % (2 * size);
    return turn < size ? turn : 2 * size - 1 - turn;
  };
  for (let row = 0; row < postcardHeight; row++) {
    const y = cityTop + row;
    for (let x = 0; x < width; x++) {
      const from = (row * postcardWidth + mirror(x - shift, postcardWidth)) * 4;
      if (city.data[from + 3]) city.data.copy(back.data, (y * width + x) * 4, from, from + 4);
    }
  }

  // Under a story's street the sky's colours run back to where they began, like a reflection. The wordmark stands there.
  const bands = 6;
  for (let band = 0; band < (ground ? bands : 0); band++) {
    back.box(0, height - ground + band * ground / bands, width, ground / bands, mixSkyColour(city.sky.horizon, city.sky.upper, (band + 0.5) / bands));
  }

  // Hamburg's quay ends early, and in Amsterdam the bridge is the dry way across.
  const lionX = shift + (city.art === "Hamburg" ? 104 : city.art === "Amsterdam" ? 128 : wide ? city.landmark - 40 : 62);
  return { flop: !wide, left: lionX, top: cityTop + city.path(lionX - shift + 20) - lionCell.height + 1 };
}

/** Pins the post's picture up in front of its city, or on plain paper, ready for the text. Nothing covers the picture itself. */
export async function drawSharingScene(sky: SharingSky, post: { city: string; country: string }, layout: SceneLayout, artwork: Buffer) {
  const { width, height, pixel, picture, captionHeight } = layout;
  const back = sheet(width, height);
  if (sky === "plain") back.box(0, 0, width, height, sharingSkyColours.plain[0]);
  const lion = sky === "plain" ? null : paintCity(back, sky, post, layout);

  const paper = { x: picture.x - border, y: picture.y - border, width: picture.width + 2 * border, height: picture.height + border + captionHeight };
  back.box(paper.x + 2, paper.y + 2, paper.width, paper.height, "#5c6f68");
  back.box(paper.x, paper.y, paper.width, paper.height, "#fffdf7");

  const [walker, pin] = await Promise.all([publicAsset("/brand/publishing/lion-sprites.png"), publicAsset("/icons/noticeboard-pushpin.png")]);
  const foreground = await back.image().composite([
    ...(lion ? [{ input: await sharp(walker).extract({ left: 0, top: 0, ...lionCell }).flop(lion.flop).png().toBuffer(), left: lion.left, top: lion.top }] : []),
    { input: pin, left: picture.x + picture.width / 2 - 8, top: picture.y - 16 },
  ]).png().toBuffer();
  const enlarge = (image: Sharp) => image.resize(width * pixel, height * pixel, { kernel: "nearest" }).png().toBuffer();
  return sharp(await enlarge(sharp(foreground))).composite([{ input: artwork, left: picture.x * pixel, top: picture.y * pixel }]).flatten().png().toBuffer();
}
