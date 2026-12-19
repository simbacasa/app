import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Roofline = "gable" | "flat" | "balcony" | "step";
type FacadeInks = { line: string; roof: string; cream: string; gold: string; wall: string };

export function drawLocalRoof(box: PixelBox, city: CityArtwork, x: number, y: number, w: number, style: Roofline, ink: FacadeInks) {
  const { line, roof, cream, wall } = ink;
  const local = x % 3;
  switch (city) {
    case "Amsterdam":
      for (let row = 0; row < 7; row++) {
        const inset = local === 0 ? Math.floor(row / 2) * 2 : local === 1 ? 2 + Math.floor(row / 3) * 2 : Math.max(2, 2 * row - 4);
        box(x + inset, y - 1 - row, w - inset * 2, 1, row % 3 === 0 ? cream : wall);
      }
      box(x + Math.floor(w / 2), y - 5, 1, 3, line);
      return true;
    case "Copenhagen":
      for (let row = 0; row < 6; row++) box(x - 1 + row, y - row, w + 2 - row * 2, 2, row % 2 ? wall : roof);
      box(x + w - 6, y - 9, 3, 5, line);
      box(x + 6, y - 3, 4, 3, cream);
      return true;
    case "London":
      box(x - 1, y - 2, w + 2, 2, cream);
      for (const offset of [2, w - 6]) {
        box(x + offset, y - 7, 4, 5, roof);
        box(x + offset, y - 8, 1, 1, line);
        box(x + offset + 2, y - 8, 1, 1, line);
      }
      return true;
    case "Rome": case "Naples":
      for (let row = 0; row < 4; row++) box(x + row * 2 - 2, y - row - 1, w + 4 - row * 4, 1, row % 2 ? wall : roof);
      for (let col = x; col < x + w; col += 4) box(col, y, 2, 1, cream);
      return true;
    case "Bali":
      for (let row = 0; row < 7; row++) box(x - 3 + row * 2, y - row, w + 6 - row * 4, 1, row % 2 ? roof : line);
      box(x - 4, y + 1, w + 8, 1, wall);
      return true;
    case "Bangkok":
      if (style !== "gable") return false;
      for (let row = 0; row < 7; row++) box(x - 3 + row * 2, y - row, w + 6 - row * 4, 1, row % 2 ? roof : ink.gold);
      box(x + Math.floor(w / 2), y - 9, 1, 3, cream);
      return true;
    case "Istanbul":
      box(x - 2, y - 1, w + 4, 2, roof);
      box(x + 2, y - 4, w - 4, 3, wall);
      box(x + 6, y - 6, w - 12, 2, roof);
      return true;
    case "Los Angeles": case "Mexico City":
      box(x - 1, y - 2, w + 2, 2, cream);
      if (style === "gable") for (let row = 0; row < 4; row++) box(x + row * 2, y - 2 - row, w - row * 4, 1, roof);
      return true;
    default: return false;
  }
}

export function drawLocalWindow(box: PixelBox, city: CityArtwork, x: number, y: number, light: string, ink: FacadeInks) {
  const { line, roof, cream, wall } = ink;
  switch (city) {
    case "Amsterdam":
      box(x,y,4,5,line); box(x+1,y+1,2,3,light); box(x,y+3,4,1,cream); box(x-1,y+5,6,1,cream);
      return true;
    case "London":
      box(x-1,y+1,6,4,cream); box(x,y,4,5,cream); box(x,y+1,1,3,light); box(x+2,y+1,2,3,light);
      return true;
    case "Rome": case "Naples": case "Mexico City":
      box(x+1,y-1,2,1,cream);box(x,y,4,5,line);box(x+1,y+1,2,3,light);
      box(x-1,y,1,4,roof);box(x+4,y,1,4,roof);box(x-1,y+5,6,1,wall);
      return true;
    case "Istanbul":
      box(x-1,y,6,5,roof);box(x,y+1,4,3,cream);
      box(x,y+1,1,2,light);box(x+2,y+1,2,2,light);box(x-1,y+5,6,1,line);
      return true;
    case "Bangkok": case "Bali":
      box(x-1,y,6,5,line);box(x,y+1,4,3,light);box(x+1,y,1,5,wall);box(x+3,y,1,5,wall);
      return true;
    default: return false;
  }
}

const motif: Partial<Record<CityArtwork, "tram" | "market" | "steam" | "water" | "lantern" | "palm" | "car">> = {
  Berlin:"tram", Hamburg:"water", Munich:"market", Paris:"steam", London:"car", Amsterdam:"water", Copenhagen:"water",
  Lisbon:"tram", Barcelona:"market", Rome:"car", Istanbul:"water", Tokyo:"tram", "Los Angeles":"car", Bangkok:"market",
  Bali:"palm", "New York":"car", "Mexico City":"market", Rio:"palm", "Buenos Aires":"steam", "Cape Town":"water",
  Kyoto:"lantern", Naples:"steam", Reykjavík:"water", Marrakech:"market", Seoul:"tram", Singapore:"lantern",
  Sydney:"water", Vancouver:"water", Honolulu:"palm", Lima:"water", Santiago:"car", Dakar:"market", Nairobi:"market",
  Mumbai:"tram", Auckland:"water", Vienna:"tram", Porto:"water",
};

export function drawNeighbourhoodMotion(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason, elapsed: number, seed: number) {
  const night = light === "night";
  const frame = Math.floor(elapsed / 125);
  const x = 119 + seed % 16;
  const wave = frame % 4;
  if (season === "spring" && frame > 11 && frame < 36) {
    const butterfly = x - frame;
    box(butterfly, 36 - wave, 1, 1, "#e4bd76");
    box(butterfly + 2, 36 - wave, 1, 1, "#e4bd76");
  }
  if (city === "Lisbon" || city === "Istanbul" || city === "Amsterdam") return; // Their dedicated tram, ferry and canal layers already run.
  if (frame < 7 || frame > 42) return;
  const type = motif[city];
  if (type === "tram" || type === "car") {
    const left = 64 + (frame - 7) * 2;
    const tram = type === "tram";
    const body = city === "Berlin" ? "#d9ae57" : city === "London" ? "#b97767" : "#b69572";
    const y = tram ? 40 : 45;
    box(left,y,tram ? 22 : 13,tram ? 7 : 4,body);
    box(left+2,y+1,tram ? 17 : 8,2,night ? "#f5d994" : "#658885");
    box(left+2,y+(tram ? 7 : 4),2,1,"#425e5b");
    box(left+(tram ? 17 : 9),y+(tram ? 7 : 4),2,1,"#425e5b");
  } else if (type === "water") {
    const left = 65 + frame;
    box(left,56+wave%2,7,1,night ? "#cfb983" : "#c2d6c8");
    box(left+32,58-wave%2,4,1,"#a4bfbc");
  } else if (type === "market" || type === "steam") {
    if (frame%12 < 7) {
      box(x+wave%2,39-wave,1,2,night ? "#e2d2ab" : "#eee4cc");
      box(x-1+wave%2,38-wave,1,1,night ? "#bcb39b" : "#eee4cc");
    }
  } else if (type === "lantern" && night) {
    box(x+wave%2,35,2,3,"#f1cb85");
  } else if (type === "palm") {
    box(x,35,5,1,night ? "#759080" : "#9bb18a");
    box(x+3+wave%2,36,3,1,night ? "#8c9881" : "#afbf91");
  }
}
