import { paintPostcardSky, type PostcardSky } from "./postcard-sky";
import { paintPostcardMoon } from "./city-life";
import type { PixelBox } from "./city-cultural-art";
import { postcardComposition } from "./postcard-grid";
import { drawTwilightSky, type PostcardLight, type PostcardSeason } from "./postcard-world";

export const quietPostcardNotes = {
  Berlin: "Berghain’s power-station façade and the distant Fernsehturm frame an open verge.",
  Rome: "The Colosseum rises beyond a quiet stone path and a single umbrella pine.",
  Amsterdam: "Three canal houses and one bridge leave the canal open for a slow boat.",
  Kyoto: "A pagoda and a single machiya sit at the edge of a seasonal garden.",
  "Cape Town": "Table Mountain rises over a coastal promenade, with a small cluster of Bo-Kaap houses.",
};
export const balancedPostcardNotes = {
  Berlin: "Altbau flats, a streetlamp and a passing cyclist bring the street back around Berghain and the Fernsehturm.",
  Rome: "Shuttered apartments and a striped café awning frame the Colosseum and umbrella pines.",
  Amsterdam: "A fuller row of gabled canal houses, bicycles and waterfront reflections surround the bridge.",
  Kyoto: "Latticed machiya and tiled roofs return to the lane beneath the pagoda, with seasonal garden movement.",
  "Cape Town": "Colourful Bo-Kaap stoops and fynbos fill the hillside below Table Mountain and a gently moving coastline.",
};
type QuietCity = keyof typeof quietPostcardNotes;
export const isQuietPostcard = (city: string): city is QuietCity => Object.hasOwn(quietPostcardNotes, city);
export const quietLionSize = { width: 46, height: 30 };
export const quietLoop = 36_000;
export function quietPhase(elapsed: number) {
  return elapsed < 4100 || (elapsed > 21_000 && elapsed < 30_000) ? "walk"
    : elapsed >= 6200 && elapsed < 14_400 ? "ambience" : "still";
}

type Paint = { box: PixelBox; night: boolean; season: PostcardSeason; ink: string; lit: string; balanced: boolean; finishBerlin?: boolean };

function skyline(box: PixelBox, points: readonly (readonly [number, number])[], base: number, colour: string) {
  for (let i = 1; i < points.length; i++) {
    const [left, top] = points[i - 1];
    const [right, next] = points[i];
    for (let x = left; x < right; x++) {
      const y = Math.round(top + (next - top) * (x - left) / (right - left));
      box(x, y, 1, base - y, colour);
    }
  }
}

function tree({ box, night, season, ink }: Paint, x: number, y: number, kind: "birch" | "pine" | "maple") {
  const bare = season === "winter" && kind !== "pine";
  const pink = kind === "maple" && season === "spring";
  const warm = season === "autumn" && kind !== "pine";
  const leaf = pink ? (night ? "#ba8297" : "#df9fb3") : warm ? (night ? "#9e705c" : "#bd7951") : (night ? "#4c7270" : "#7e9f74");
  const tip = pink ? "#ebbbc3" : warm ? "#d9a061" : night ? "#688479" : "#a8b789";
  box(x, y - 17, 2, 17, kind === "birch" && !night ? "#bfb2a0" : ink);
  for (const [dx, dy] of [[-5,-12],[4,-15],[-3,-18],[4,-21]]) {
    box(x + Math.min(dx, 0), y + dy, Math.abs(dx) + 1, 1, ink);
    if (!bare) {
      box(x + dx - 4, y + dy - 4, 10, 5, leaf);
      box(x + dx - 2, y + dy - 5, 6, 2, tip);
    }
  }
  if (kind === "pine") {
    box(x - 15, y - 23, 31, 5, leaf);
    box(x - 10, y - 26, 22, 4, tip);
  }
}

function berlin({ box, night, ink, lit, season, ...rest }: Paint) {
  const stone = night ? "#879393" : "#baa98c";
  const sunlit = night ? "#a4a69a" : "#d3c4a4";
  const shade = night ? "#596f72" : "#9c917b";
  box(204, 12, 1, 51, shade);
  box(201, 25, 7, 8, shade);
  box(199, 27, 11, 4, shade);
  box(200, 28, 9, 1, night ? "#bda783" : "#c9c6aa");
  box(203, 26, 2, 1, night ? "#abb3a5" : "#dbd6bc");
  box(17, 59, 224, 9, night ? "#607d71" : "#a1af83");
  // Keep the factory legible at the back of the street, behind the Altbau frontage.
  const venue: PixelBox = rest.finishBerlin
    ? (x, y, w, h, colour) => {
        const left = Math.round(92 + (x - 49) * .69);
        const top = Math.round(66 + (y - 66) * .78);
        box(left, top, Math.max(1, Math.round(w * .69)), Math.max(1, Math.round(h * .78)), colour);
      }
    : box;
  venue(49, 39, 24, 27, shade);
  venue(67, 25, 94, 41, stone);
  venue(161, 30, 30, 36, shade);
  venue(64, 24, 100, 3, sunlit);
  venue(73, 21, 82, 3, stone);
  venue(163, 29, 29, 2, stone);
  venue(67, 59, 124, 7, shade);
  for (let x = 73; x <= 145; x += 12) {
    venue(x, 32, 7, 17, ink);
    venue(x + 1, 33, 5, 15, night && x === 121 ? "#c9ab7f" : shade);
    venue(x + 3, 33, 1, 16, ink);
    venue(x, 37, 7, 1, ink);
    venue(x, 45, 7, 1, ink);
    venue(x - 2, 30, 2, 23, sunlit);
    venue(x + 1, 54, 5, 4, ink);
  }
  for (const x of [165, 174, 183]) venue(x, 39, 4, 13, ink);
  venue(107, 57, 14, 9, ink);
  venue(111, 58, 6, 8, "#59605a");
  if (season === "winter") {
    venue(73, 20, 82, 1, "#e4e6d9");
    box(12, 65, 228, 2, "#c8d1c6");
  }
  if (rest.balanced) {
    const facades = [[0, 34, 30, "#bf9f82", "#877e75"], [28, 29, 33, "#d5bea0", "#a69886"], [234, 40, 36, "#b7887e", "#8c7c78"]] as const;
    for (const [x, y, w, day, dark] of facades) {
      box(x, y, w, 67 - y, night ? dark : day);
      box(x, y - 2, w, 3, night ? "#748184" : "#b2a08a");
      box(x + 2, y + 2, w - 4, 1, sunlit);
      for (let row = y + 6; row < 59; row += 9) for (let col = x + 5; col < x + w - 5; col += 8) {
        box(col - 1, row - 1, 6, 1, sunlit);
        box(col, row, 4, 5, night && (col + row) % 4 ? lit : ink);
        if (row > y + 10) box(col - 1, row + 5, 6, 1, ink);
      }
      box(x + w - 9, 59, 5, 8, ink);
    }
    box(193, 57, 1, 12, ink);
    box(190, 56, 6, 2, night ? lit : ink);
    tree({ box, night, ink, lit, season, ...rest }, 19, 70, "birch");
  }
  tree({ box, night, ink, lit, season, ...rest }, 226, 68, "birch");
  box(31, 68, 20, 2, night ? "#899183" : "#b8b195");
}

function rome(p: Paint) {
  const { box, night, season, ink, lit } = p;
  const stone = night ? "#ab9883" : "#d4ad83";
  const trim = night ? "#c0aa8c" : "#ebcb9b";
  const hollow = night ? "#586567" : "#9a795d";
  skyline(box, [[0,59],[29,55],[64,59],[122,53],[166,57],[225,49],[270,57]], 72, night ? "#647c72" : season === "summer" || season === "dry" ? "#b9ad80" : "#a8ad7b");
  box(80, 43, 110, 26, stone);
  box(82, 30, 88, 14, stone);
  box(86, 24, 65, 7, stone);
  box(148, 29, 10, 4, stone);
  box(168, 36, 11, 8, stone);
  box(187, 50, 9, 19, stone);
  for (const [y, start, end] of [[32,89,158],[45,86,181],[57,86,195]]) {
    box(start - 4, y - 2, end - start + 5, 2, trim);
    for (let x = start; x < end - 4; x += 10) {
      box(x + 1, y + 1, 4, 2, hollow);
      box(x, y + 3, 6, 7, hollow);
      if (night && x % 3 === 0) box(x + 1, y + 7, 4, 2, lit);
    }
  }
  if (p.balanced) {
    for (const [x,y,w,wall] of [[0,34,32,"#c89678"],[28,43,35,"#d4af83"],[214,35,29,"#c88a73"],[240,28,30,"#d4ae85"]] as const) {
      box(x,y,w,71-y,night?"#9b8078":wall);
      box(x-1,y-2,w+2,2,night?"#796e68":"#9d7160");
      for(let row=y+6;row<63;row+=10) for(let col=x+6;col<x+w-5;col+=10) {
        box(col,row,3,5,night && (col+row)%3 ? lit : hollow);
        box(col-2,row,2,5,night?"#647977":"#77907e");
        box(col+3,row,2,5,night?"#647977":"#77907e");
        if(row>y+11) box(col-3,row+5,9,1,ink);
      }
      box(x+w-9,63,5,8,ink);
    }
    box(31,60,21,3,"#a97668");
    for (const x of [33,39,45,51]) box(x,60,2,3,"#d8bd98");
    box(44,68,7,1,ink);
    box(46,69,1,3,ink);
  }
  tree(p, p.balanced ? 70 : 46, 70, "pine");
  tree(p, p.balanced ? 203 : 222, 69, "pine");
  box(10, 70, 53, 2, ink);
  if (season === "spring") for (const x of [53, 57, 211]) box(x, 68 - x % 2, 2, 1, night ? "#b69493" : "#dcb39d");
}

function amsterdam({ box, night, ink, lit, season, balanced }: Paint) {
  const water = night ? "#507581" : "#8eb7ba";
  box(0, 52, 270, 21, water);
  box(0, 52, 155, 2, night ? "#8c9788" : "#b8b8a0");
  const walls = night ? ["#8b7770","#7d9191","#a99782"] : ["#b78471","#85a6a2","#cfaf87"];
  const houses = balanced ? [[2,0,33],[0,24,28],[1,50,22],[2,77,31],[0,103,36],[1,215,34],[2,242,28]]
    : [[0,24,28],[1,53,22],[2,81,31]];
  for (const [i, x, y] of houses) {
    box(x, y, 25, 24 + 28 - y, walls[i]);
    for (let stair = 0; stair < 4; stair++) box(x + stair * 3, y - stair * 2 - 2, 25 - stair * 6, 2, walls[i]);
    for (const pane of [x + 5, x + 15]) {
      box(pane, y + 4, 5, 6, night ? lit : ink);
      box(pane, y + 14, 5, 5, night ? "#bdad88" : ink);
      if (balanced) {
        box(pane + 2,y+4,1,6, night ? "#877f75" : "#c2b79f");
        box(pane-1,y+10,7,1,night?"#9e9387":"#d6c6a9");
        if (night) box(pane, 55 + pane % 4, 4, 1, "#b6a384");
      }
    }
    if (season === "winter") box(x + 9, y - 8, 7, 1, "#d4ded7");
  }
  for (let x = 132; x < 237; x++) {
    const arch = Math.max(0, Math.round(14 * (1 - ((x - 185) / 53) ** 2)));
    box(x, 62 - arch, 1, 6, night ? "#9c9181" : "#b39078");
    box(x, 61 - arch, 1, 2, ink);
  }
  for (const x of [131, 233]) {
    box(x, 63, 6, 10, night ? "#8f887c" : "#a78c76");
    box(x, 68, 6, 1, night ? "#a79a88" : "#c3a58b");
  }
  if (balanced) {
    for (const x of [20, 49, 88, 114, 243, 260]) box(x, 58 + x % 9, 8, 1, night ? "#819b9b" : "#b1cac2");
    bicycle(box, 105, 50, ink, "#b28c76");
    bicycle(box, 244, 51, ink, "#88988a");
  }
  if (season === "spring") for (const x of [12, 15, 20, 116, 121]) box(x, 49 - x % 2, 2, 3, x % 2 ? "#cb8d98" : "#dcc16d");
}

function kyoto(p: Paint) {
  const { box, night, season, ink, lit } = p;
  skyline(box, [[0,56],[39,40],[82,46],[133,30],[179,43],[225,33],[270,47]], 73, night ? "#5d7d79" : "#a6bda2");
  skyline(box, [[0,62],[44,56],[88,62],[124,53],[176,60],[211,56],[270,64]], 73, night ? "#68877b" : "#95ab83");
  for (const [y, w] of [[58,60],[48,49],[38,39],[28,29],[20,19]]) {
    box(Math.floor(190 - w / 2), y - 3, w - 10, 12, night ? "#997f72" : "#b69a7f");
    box(Math.floor(185 - w / 2), y, w, 2, ink);
    box(Math.floor(188 - w / 2), y - 2, w - 6, 2, night ? "#778986" : "#72847a");
    if (season === "winter") box(Math.floor(190 - w / 2), y - 3, w - 10, 1, "#d2ded7");
  }
  box(162, 67, 46, 3, night ? "#829488" : "#a9aa91");
  box(157, 70, 56, 3, night ? "#8e9b90" : "#b5b39a");
  box(182, 63, 7, 5, night ? "#e5bd80" : ink);
  box(184, 10, 2, 10, ink);
  box(32, 50, 56, 20, night ? "#8f7764" : "#b49a7e");
  box(25, 47, 70, 4, ink);
  box(32, 44, 58, 3, night ? "#78928b" : "#8d9a8d");
  box(40, 55, 11, 10, night ? lit : "#a9876a");
  box(60, 55, 14, 10, night ? lit : "#d4b68d");
  for (const x of [43, 48, 65, 69]) box(x, 55, 1, 10, ink);
  box(81, 55, 3, 5, night ? "#eac17f" : "#c39472");
  if (p.balanced) {
    for (const [x,y,w] of [[0,51,32],[85,54,30],[214,52,55]]) {
      box(x,y,w,71-y,night?"#877769":"#b7997d");
      box(x-2,y-2,w+4,3,ink);
      box(x+2,y-5,w-4,2,night?"#728b86":"#83958b");
      if (season === "winter") box(x+3,y-6,w-6,1,"#d5e0dc");
      for(let col=x+4;col<x+w-5;col+=9) {
        box(col,y+5,6,9,night && col % 3 ? lit : "#987e69");
        box(col+2,y+5,1,9,ink);
        box(col,y+9,6,1,ink);
      }
      box(x+w-7,y+6,3,5,night?lit:"#bf927a");
    }
    for (const x of [39,93,105,143,225,249]) box(x,70-x%4,5,2,season==="autumn"?"#bb855c":"#8ca27d");
  }
  tree(p, 118, 71, "maple");
  tree(p, 244, 72, "maple");
}

function capeTown({ box, night, ink, lit, season, balanced }: Paint) {
  const stone = night ? "#66818a" : "#94a9a0";
  skyline(box, [[0,57],[32,50],[55,38],[69,22],[91,21],[128,23],[156,23],[182,35],[201,49],[223,52],[270,60]], 72, stone);
  skyline(box, [[0,62],[31,55],[60,53],[84,44],[121,48],[163,56],[203,52],[244,59],[270,58]], 73, night ? "#72928a" : "#a9b393");
  box(161, 60, 109, 13, night ? "#4d7482" : "#87b2b7");
  const walls = night ? ["#a8787b","#b2987d","#779792"] : ["#cf9090","#d9b786","#8cb3a6"];
  const houses = balanced ? [[2,4,50,29],[0,34,47,28],[1,62,42,29],[2,91,48,29],[0,120,54,26],[1,145,57,23]]
    : [[0,34,52,29],[1,62,47,30],[2,91,55,26]];
  for (const [i,x,y,w] of houses) {
    box(x, y, w, 69 - y, walls[i]);
    box(x - 1,y - 2,w + 2, 2, night ? "#b8af97" : "#d1c6a9");
    box(x + 5,y + 5,5,5,night ? lit : ink);
    box(x + w - 9,y + 8,4,69-y-8,ink);
    if (balanced) {
      box(x+3,y+4,9,1,night?"#b8ab9a":"#e6d3b8");
      box(x+12,y+7,4,4,night?"#aeb4a0":"#728984");
      box(x+w-11,69,9,2,night?"#9a9e90":"#cdbc9c");
    }
  }
  if (balanced) {
    for (const [x,y,w] of [[181,64,15],[208,69,10],[230,63,19],[250,67,13]]) box(x,y,w,1,night?"#7f9b9e":"#bdd2c4");
  }
  for (const x of balanced ? [17, 116, 139, 173, 245] : [15, 126, 137, 245]) {
    box(x, 67, 11, 4, night ? "#759283" : "#839875");
    box(x + 2, 65, 6, 2, season === "summer" || season === "dry" ? "#b2a778" : "#98aa86");
    if (season === "spring") box(x + 3, 65, 2, 1, "#dcae96");
  }
}

const compositions = { Berlin: berlin, Rome: rome, Amsterdam: amsterdam, Kyoto: kyoto, "Cape Town": capeTown };

export function paintQuietPostcard(box: PixelBox, city: QuietCity, light: PostcardLight, season: PostcardSeason, balanced = false, finishBerlin = false, atmosphere?: PostcardSky) {
  const night = light === "night";
  if (atmosphere) paintPostcardSky(box, 270, 90, 50, atmosphere);
  else {
    box(0, 0, 270, 90, night ? "#405d72" : "#b9d1cc");
    box(0, 23, 270, 52, night ? "#466476" : "#bfd3ca");
    box(0, 42, 270, 33, night ? "#4e6c79" : "#c6d6c6");
    drawTwilightSky(postcardComposition(box), light);
  }
  if (night) {
    paintPostcardMoon(box, 234, 13);
    for (const [x,y] of [[20,12],[99,9],[213,7],[254,26]]) box(x,y,1,1,"#d4c9a7");
  }
  if (balanced && !night) {
    for (const [x,y,w] of [[15,14,32],[120,8,39],[222,18,24]]) {
      box(x,y,w,2,atmosphere?.cloudEdge ?? "#d2dacf");
      box(x+7,y-2,w-14,2,atmosphere?.cloud ?? "#d9dfd0");
    }
  }
  compositions[city]({ box, night, season, balanced, finishBerlin, ink: night ? "#40595c" : "#63776b", lit: "#e5bd80" });
  const snow = season === "winter" && (city === "Berlin" || city === "Kyoto" || city === "Amsterdam");
  box(0, 73, 270, 17, snow ? (night ? "#a9b7ba" : "#d9ddd0") : night ? "#89938b" : "#c8bd9f");
  box(0, 74, 270, 1, night ? "#a9ac9b" : "#ddd0b0");
  box(0, 87, 270, 3, night ? "#738780" : "#b5ad90");
  if (balanced) {
    const seam = night ? "#7b8985" : "#bab092";
    for (let x = 7; x < 270; x += city === "Rome" ? 11 : 26) box(x,83+x%3,4,1,seam);
    if (city === "Amsterdam" || city === "Cape Town") box(0, 76, 270, 1, night ? "#b3ada0" : "#ded0b3");
  }
  for (const [x,y,len] of [[9,81,8],[42,85,5],[79,79,6],[133,84,7],[190,81,9],[236,85,6]]) {
    box(x,y,len,1,night ? "#788b86" : "#b9ad91");
  }
}

function bicycle(box: PixelBox, x: number, y: number, ink: string, frame: string) {
  for (const dx of [0, 8]) {
    box(x+dx+1,y-3,3,1,ink); box(x+dx,y-2,1,2,ink);
    box(x+dx+4,y-2,1,2,ink); box(x+dx+1,y,3,1,ink);
  }
  box(x+4,y-2,5,1,frame); box(x+6,y-5,1,4,frame); box(x+9,y-6,2,2,ink);
}

export function balancedPhase(city: QuietCity, elapsed: number) {
  const offset = { Berlin: 0, Rome: 900, Amsterdam: 400, Kyoto: 1500, "Cape Town": 750 }[city];
  return { primary: (elapsed - 6200 - offset) / 8000, secondary: (elapsed - 16_000 - offset) / 3500 };
}

export function balancedIsMoving(city: QuietCity, elapsed: number) {
  const { primary, secondary } = balancedPhase(city, elapsed);
  return (primary > 0 && primary < 1) || (secondary > 0 && secondary < 1);
}

export function paintBalancedMotion(box: PixelBox, city: QuietCity, light: PostcardLight, season: PostcardSeason, elapsed: number, finishBerlin = false) {
  const { primary, secondary } = balancedPhase(city, elapsed);
  const night = light === "night";
  if (primary > 0 && primary < 1) {
    if (city === "Berlin") {
      const x = Math.round(-14 + 285 * primary);
      bicycle(box, x, 72, "#536965", "#b68762");
      box(x+5,64,3,5,night?"#938d7b":"#829584");
      box(x+7,62,3,2,night?"#c7ab8b":"#b79980");
    } else paintQuietMotion(box, city, light, season, 6200 + 8200 * primary);
  }
  if (secondary > 0 && secondary < 1) {
    const t = secondary;
    if (city === "Cape Town" || city === "Amsterdam") {
      const x = (city === "Cape Town" ? 211 : 101) + Math.round(21*t);
      box(x, 70, Math.round(9*Math.sin(Math.PI*t)), 1, night?"#8ca5a3":"#c7d7c8");
    } else if (city === "Kyoto" && season === "autumn") {
      box(119 + Math.round(8*t), 52 + Math.round(12*t), 2, 1, night?"#ad8066":"#c48760");
    } else if (city === "Berlin" && season === "winter") {
      if (!finishBerlin) box(225 + Math.round(3*t), 37 + Math.round(26*t), 1, 2, "#e4e6d9");
    } else if (!night && city !== "Kyoto") {
      const x = 107 + Math.round(12*t);
      box(x, 12, Math.round(14*Math.sin(Math.PI*t)), 1, "#d9dfd0");
    }
  }
}

/** One brief local movement, between Simba's two walking beats. */
export function paintQuietMotion(box: PixelBox, city: QuietCity, light: PostcardLight, season: PostcardSeason, elapsed: number) {
  const t = (elapsed - 6200) / 8200;
  if (t <= 0 || t >= 1) return;
  const night = light === "night";
  if (city === "Amsterdam") {
    const x = Math.round(-23 + 157 * t);
    const boat: PixelBox = (left, top, width, height, colour) => {
      const clipped = Math.min(width, 132 - left);
      if (clipped > 0) box(left, top, clipped, height, colour);
    };
    boat(x, 65, 22, 3, night ? "#667577" : "#a47d64");
    boat(x + 4, 62, 12, 3, night ? "#b29e81" : "#c4ab80");
    boat(x + 5, 63, 5, 2, night ? "#e5bd80" : "#7f9692");
    boat(x - 4, 69, 13, 1, night ? "#799496" : "#b2c8bc");
  } else if (city === "Cape Town") {
    const x = Math.round(167 + 97 * t);
    box(x, 66, 3 + Math.round(9 * Math.sin(Math.PI * t)), 1, night ? "#83a0a1" : "#bbcebf");
  } else if (city === "Kyoto" && season === "spring") {
    for (const [dx, dy] of [[0,0],[11,7]]) box(113 + dx + Math.round(12 * t), 50 + dy + Math.round(8 * t), 2, 1, night ? "#bd879e" : "#e7b0be");
  } else {
    const x = Math.round(-10 + 281 * t);
    const y = 16 + Math.round(3 * Math.sin(t * Math.PI));
    const feather = night ? "#8c9da1" : "#879e96";
    box(x, y, 3, 1, feather);
    box(x + 3, y + (Math.floor(elapsed / 430) % 2), 3, 1, feather);
  }
}

export function quietLionPose(elapsed: number, resting: boolean) {
  const entering = elapsed < 4100;
  const leaving = elapsed > 21_000 && elapsed < 30_000;
  const walking = !resting && (entering || leaving);
  const x = resting ? 54 : entering ? -46 + 100 * elapsed / 4100
    : elapsed < 21_000 ? 54 : 54 + Math.min(1, (elapsed - 21_000) / 9000) * 218;
  return { left: Math.round(x), top: 79 - Math.round(quietLionSize.height * 25 / 26),
    column: walking ? Math.floor(elapsed / 143) % 6 : 0, row: walking ? 1 : 0, direction: -1 };
}
