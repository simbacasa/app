import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

export function paintPostcardMoon(box: PixelBox, x: number, y: number) {
  const shape = ["..g..", ".gi..", "gii..", "giii.", ".iggg", "..gg."];
  for (const [row, pixels] of shape.entries()) {
    for (const [column, tone] of Array.from(pixels).entries()) {
      if (tone !== ".") box(x + column, y + row, 1, 1, tone === "i" ? "#f5e4bd" : "#dfcba2");
    }
  }
}

function vehicle(box: PixelBox, x: number, y: number, width: number, body: string, roof: string, night: boolean) {
  box(x, y, width, 7, body);
  box(x + 2, y - 3, width - 6, 3, roof);
  for (let i = 3; i < width - 5; i += 5) box(x + i, y + 1, 3, 2, "#7b9b9a");
  for (const wheel of [x + 3, x + width - 6]) box(wheel, y + 6, 3, 3, "#48605c");
  box(x + width - 2, y + 4, 2, 1, night ? "#ffe4a8" : "#e2cfad");
}

export function paintLocalMoments(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason, elapsed: number, seed: number) {
  const night = light === "night";
  const phase = ((elapsed + seed % 3100) % 18_000) / 18_000;
  const accent = night ? "#e5c28a" : "#eee0bf";

  if (city === "Amsterdam" && phase > .55 && phase < .83) {
    const x = 181 + Math.round((phase - .55) * 238);
    const y = 69;
    for (const wheel of [x, x + 8]) {
      box(wheel + 1, y + 4, 3, 1, "#496763");
      box(wheel, y + 1, 1, 3, "#496763");
      box(wheel + 4, y + 1, 1, 3, "#496763");
    }
    box(x + 4, y + 1, 6, 1, "#496763"); box(x + 6, y - 1, 2, 3, "#a17c69");
  } else if (city === "Istanbul" && phase > .64 && phase < .86) {
    const x = 205 + Math.floor((phase - .64) * 145);
    box(x, 74, 7, 3, "#837877"); box(x + 6, 72, 4, 4, "#837877");
    box(x + 7, 71, 1, 2, "#837877"); box(x + 9, 71, 1, 2, "#837877");
    box(x - 2, 72, 3, 1, "#837877");
    box(x + Math.floor(elapsed / 220) % 2, 77, 1, 1, "#655f65"); box(x + 6, 77, 1, 1, "#655f65");
  } else if (city === "Bangkok" && phase > .34 && phase < .69) {
    const x = 31 + Math.floor((phase - .34) * 212);
    vehicle(box, x, 72, 16, "#86958d", "#b58e64", night);
    box(x + 1, 70, 2, 6, "#537173");
  } else if (city === "Mumbai" && phase > .39 && phase < .72) {
    vehicle(box, 12 + Math.floor((phase - .39) * 226), 73, 21, "#526966", "#c5a15e", night);
  } else if (city === "Dakar" && phase > .30 && phase < .62) {
    const x = 17 + Math.floor((phase - .30) * 247);
    vehicle(box, x, 70, 25, "#5f8c9b", "#d0a85e", night);
    box(x + 2, 73, 19, 1, "#e1c581"); box(x + 3, 74, 3, 1, "#ad766e");
  } else if (city === "Nairobi" && phase > .38 && phase < .65) {
    const x = 78 + Math.floor((phase - .38) * 316);
    vehicle(box, x, 73, 27, "#8d7f94", "#d0b38b", night);
    for (let dx = 3; dx < 21; dx += 4) box(x + dx, 77, 2, 1, "#d0b38b");
  } else if (city === "Sydney" && phase > .13 && phase < .66) {
    const x = 75 + Math.floor((phase - .13) * 195);
    box(x, 79, 27, 3, "#687e70"); box(x + 4, 75, 18, 4, accent);
    box(x + 8, 73, 10, 2, "#a98b69"); box(x + 7, 76, 11, 1, "#67888a");
    box(x - 5, 83, 10, 1, accent);
  } else if (city === "Vancouver" && phase > .28 && phase < .62) {
    const x = 152 + Math.floor((phase - .28) * 260);
    const y = 74 - Math.floor((phase - .28) * 44);
    box(x, y, 15, 2, accent); box(x + 4, y - 3, 9, 2, "#a98078");
    box(x + 5, y + 2, 2, 3, "#557582"); box(x + 11, y + 2, 2, 3, "#557582");
    box(x + 3, y + 5, 12, 1, accent);
  } else if (city === "Rome" && phase > .45 && phase < .72) {
    const x = 167 + Math.floor((phase - .45) * 247);
    box(x, 77, 10, 2, "#a48175"); box(x + 4, 73, 2, 4, "#a48175");
    box(x + 5, 72, 3, 1, "#597b78"); box(x, 79, 2, 2, "#54645d"); box(x + 8, 79, 2, 2, "#54645d");
  } else if ((city === "Munich" || city === "Singapore" || city === "Lima") && phase > .40 && phase < .61) {
    const x = city === "Munich" ? 178 : city === "Singapore" ? 55 : 189;
    const rise = Math.round((phase - .40) * 24);
    box(x + rise % 3, 69 - rise, 1, 2, accent);
  }

  if (season === "winter" && light === "night" && city === "Reykjavík" && phase > .2 && phase < .66) {
    for (let x = 32; x < 111; x++) {
      const y = 13 + Math.round(3 * Math.sin(x / 13 + elapsed / 2800));
      box(x, y, 1, 1, "#76978f");
      if (x % 3 === 0) box(x, y + 1, 1, 1, "#688c87");
    }
  }
}
