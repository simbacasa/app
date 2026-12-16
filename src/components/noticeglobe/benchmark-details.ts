import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Palette = { ink: string; wood: string; stone: string; window: string; leaves: string };
const wheels = [" ·· ", "·  ·", "·  ·", " ·· "];

function bicycle(box: PixelBox, x: number, y: number, p: Palette) {
  for (const offset of [0, 9]) wheels.forEach((row, dy) => [...row].forEach((pixel, dx) => {
    if (pixel !== " ") box(x + offset + dx, y + dy, 1, 1, p.ink);
  }));
  box(x + 2, y + 1, 9, 1, p.wood);
  box(x + 5, y - 2, 1, 4, p.wood);
  box(x + 4, y - 2, 3, 1, p.ink);
  box(x + 9, y - 3, 2, 1, p.ink);
  box(x + 10, y - 2, 1, 4, p.ink);
}

function terrace(box: PixelBox, x: number, y: number, p: Palette) {
  box(x - 4, y + 1, 3, 1, p.wood);
  box(x - 4, y - 1, 1, 4, p.ink);
  box(x + 2, y - 1, 7, 1, p.stone);
  box(x + 5, y, 1, 4, p.ink);
  box(x + 4, y - 3, 2, 2, p.window);
  box(x + 10, y + 1, 3, 1, p.wood);
  box(x + 12, y - 1, 1, 4, p.ink);
}

function seasonalTree(box: PixelBox, x: number, y: number, season: PostcardSeason, p: Palette, japanese = false) {
  const flower = japanese ? "#e9aabc" : "#dfbfa8";
  const tint = season === "autumn" ? (japanese ? "#a86055" : "#b87d4f") : season === "spring" ? "#8ead7a" : p.leaves;
  box(x, y - 15, 2, 15, p.wood);
  for (const [dx, dy, run] of [[-5, -12, 6], [1, -18, 5], [-2, -15, 3], [4, -10, 4]]) {
    box(x + dx, y + dy, run, 1, p.wood);
    box(x + dx, y + dy - 2, 1, 2, p.wood);
  }
  if (season === "winter") {
    box(x - 5, y - 13, 5, 1, p.stone);
    box(x + 1, y - 19, 5, 1, p.stone);
    return;
  }
  for (const [dx, dy, w, h] of [[-11,-16,11,5],[-5,-21,12,8],[4,-17,9,6],[-7,-13,15,4],[7,-13,7,3]]) {
    box(x + dx, y + dy, w, h, tint);
    box(x + dx + 2, y + dy - 1, w - 4, 1, tint);
  }
  const accent = season === "spring" ? flower : season === "autumn" ? "#e2ad65" : "#9bb687";
  for (const [dx, dy] of [[-8,-15],[-5,-18],[-2,-20],[4,-19],[8,-16],[-1,-14],[4,-12],[10,-12]]) {
    box(x + dx, y + dy, season === "spring" ? 3 : 2, 2, accent);
    if (season === "spring") box(x + dx + 1, y + dy, 1, 1, "#f5d9c4");
  }
  if (season === "spring" || season === "autumn") {
    for (const dx of [-8,-3,3,7,10]) box(x + dx, y + dx % 2, 2, 1, accent);
  }
}

const monthsOfWinter = "#e9e9dc";

function archedDoor(box: PixelBox, x: number, y: number, trim: string, door: string, fanlight: string) {
  box(x + 2, y, 7, 1, trim);
  box(x + 1, y + 1, 9, 2, trim);
  box(x, y + 3, 11, 12, trim);
  box(x + 2, y + 4, 7, 11, door);
  box(x + 3, y + 3, 5, 2, fanlight);
  box(x + 7, y + 10, 1, 1, trim);
  box(x - 1, y + 15, 13, 1, trim);
}

export function paintReferenceFinishes(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason) {
  const night = light === "night";
  const ink = night ? "#394e55" : "#51655d";
  const stone = night ? "#b9a887" : "#e4d1ad";
  const lit = night ? "#eac17d" : "#90a9a0";
  const warm = night ? "#c59266" : "#b17e60";
  const plaster = (day: string, dark: string) => night ? dark : day;

  if (city === "Berlin") {
    // Gründerzeit: a stucco corner bay, mansard dormers and a carriage entrance.
    box(51,26,47,5,ink); box(56,24,38,2,"#71877c");
    for (const x of [61,82]) {
      box(x,22,10,5,stone); box(x+2,20,6,2,ink); box(x+3,23,4,3,lit);
    }
    const wall = plaster("#d3af94","#917e75");
    box(224,33,45,38,wall); box(221,32,49,2,stone);
    box(233,31,26,2,ink); box(239,28,14,3,stone); box(245,27,3,1,ink);
    box(253,35,3,35,stone);
    for (const y of [42,53]) {
      for (const x of [230,243,259]) {
        box(x+1,y-2,5,1,stone); box(x,y-1,7,2,stone);
        box(x+1,y+1,5,6,ink); box(x+2,y+2,3,4,lit);
        box(x-1,y+7,9,1,stone);
      }
      box(238,y+7,12,1,ink); box(239,y+5,1,2,ink); box(248,y+5,1,2,ink);
      box(241,y+5,5,2,"#87926b");
      if (season === "spring" || season === "summer") box(242,y+4,3,1,"#e3a79a");
    }
    archedDoor(box,241,57,stone,"#627c70",lit);
    box(191,63,20,4,"#607d70"); box(193,64,3,1,stone); box(198,64,3,1,stone); box(204,64,5,1,stone);
    if (season === "winter") {
      box(58,23,35,1,monthsOfWinter); box(225,31,43,1,monthsOfWinter);
    }
  } else if (city === "Lisbon") {
    // A broad tiled townhouse and narrow adjoining stair house break up the roofline.
    for (const [x,y,w,tone] of [[53,45,12,"#c49b86"],[107,40,13,"#d1ac8d"],[197,29,12,"#9faca2"]] as const) {
      box(x,y,w,13,plaster(tone,"#8b7b76")); box(x+1,y-2,w-2,2,warm);
      box(x+3,y-4,w-6,2,warm); box(x+3,y+4,5,5,lit);
      box(x+2,y+9,7,1,stone);
    }
    const blue = plaster("#6a98a6","#607e8e");
    box(32,42,26,20,stone); box(32,41,26,2,warm);
    box(34,39,22,2,warm); box(36,37,18,2,warm);
    for (let y=44; y<60; y+=3) for (let x=34; x<56; x+=3) {
      box(x+1,y,1,3,blue); box(x,y+1,3,1,blue);
    }
    for (const x of [36,47]) {
      box(x,47,7,7,ink); box(x+1,48,5,5,lit);
      box(x-1,54,9,1,ink); box(x-1,52,1,2,ink); box(x+7,52,1,2,ink);
    }
    box(40,56,8,7,ink); box(42,57,4,6,plaster("#94a6a0",lit));
    const roof = plaster("#bc795c","#986d64");
    box(174,24,24,2,roof); box(176,22,20,2,roof); box(179,20,14,2,roof); box(182,18,8,2,roof);
    box(193,17,3,6,roof);
    box(177,29,6,9,lit); box(191,28,5,10,lit);
    for (const x of [175,188]) {
      box(x,38,11,1,ink); for (let dx=0;dx<11;dx+=3) box(x+dx,35,1,3,ink);
    }
  } else if (city === "Kyoto") {
    // Timber lattice, a low noren, roof tiles and pools of lantern light.
    for (const [x,y,w] of [[10,51,33],[58,49,29],[215,51,39]]) {
      box(x,y,w,2,plaster("#66796e","#606b64"));
      for (let dx=1; dx<w-1; dx+=4) box(x+dx,y-1,3,1,ink);
      box(x+4,y+4,w-8,9,plaster("#ad826e","#826a60"));
      for (let dx=5; dx<w-4; dx+=2) box(x+dx,y+5,1,7,ink);
      box(x+5,y+7,w-10,1,lit);
    }
    box(22,57,13,4,plaster("#8a9b91","#9c867f"));
    box(28,57,1,4,ink);
    for (const x of [36,83,242]) {
      box(x+1,61,1,3,ink); box(x,64,4,3,lit); box(x+1,67,2,1,warm);
      if (night) box(x-1,72,6,1,"#b8a080");
    }
    if (season === "winter") for (const [x,y,w] of [[10,48,28],[61,46,22],[217,48,31]]) box(x,y,w,2,plaster(monthsOfWinter,"#b4c6c6"));
    if (season === "spring") for (const [x,y] of [[107,53],[196,53]]) {
      const petal = plaster("#e9acbd","#bd899d");
      const highlight = plaster("#f0c4ca","#d0a1a1");
      box(x-9,y,13,3,petal);box(x-3,y-3,11,4,petal);box(x+4,y+1,9,3,petal);
      box(x-7,y,3,1,highlight);box(x+1,y-2,4,1,highlight);box(x+7,y+2,3,1,highlight);
    }
    if (season === "summer") for (const x of [104,192]) {
      box(x-10,59,13,6,"#648b69"); box(x-6,55,14,6,"#7da379"); box(x+2,59,10,4,"#92ac78");
    }
    if (season === "autumn") for (const x of [107,192]) {
      box(x-5,57,8,3,"#bd7053"); box(x+3,61,6,3,"#df9f65"); box(x+7,70,6,1,"#c07d5b");
    }
  } else if (city === "Cape Town") {
    const row = [[9,51,27,"#d496aa","#ab788d"],[39,47,28,"#d9b670","#a59165"],[70,52,29,"#77b6ac","#6c9896"],[101,57,22,"#ce9380","#9e736d"],[195,56,19,"#a0af79","#818d72"]] as const;
    for (const [x,y,w,day,evening] of row) {
      box(x,y,w,69-y,plaster(day,evening)); box(x-1,y-2,w+2,2,stone);
      box(x+3,y-3,w-7,1,plaster(day,evening));
      box(x+4,y+4,7,8,stone); box(x+5,y+5,5,6,lit); box(x+7,y+5,1,6,ink);
      box(x+16,y+2,7,69-y-2,stone); box(x+17,y+3,5,69-y-3,ink);
      box(x+18,y+4,3,2,lit); box(x+15,69,9,1,stone); box(x+13,70,13,1,stone);
    }
    const shrub = season === "summer" ? "#8f9b72" : "#789a7d";
    for (const [x,y] of [[181,74],[199,77],[218,73],[252,77]]) {
      box(x,y-4,2,6,shrub); box(x-4,y-2,9,3,shrub); box(x-5,y-4,4,2,shrub); box(x+3,y-5,3,3,shrub);
      if (season === "spring" || season === "winter") {
        box(x-4,y-5,3,2,"#dba3a0"); box(x+3,y-6,2,2,"#cda17b");
      }
    }
  } else if (city === "New York") {
    // A stepped art-deco crown and roof tanks vary the skyline above the brownstones.
    box(111,22,20,31,plaster("#8ca2a2","#758a98"));
    box(113,18,16,4,plaster("#9aabaa","#81929a"));
    box(115,14,12,4,stone); box(118,10,6,4,stone);
    box(120,7,2,3,plaster("#899795",lit)); box(120,3,1,4,ink);
    for(let y=25;y<48;y+=5) for(const x of [114,120,125]) box(x,y,2,2,night && (x+y)%3!==0?lit:ink);
    for (const [x,y] of [[31,31],[220,30]]) {
      box(x+2,y-2,8,1,ink); box(x,y-1,12,2,ink);
      box(x,y+1,12,5,plaster("#a48a72","#7c7169"));
      for(const dx of [1,5,9]) box(x+dx,y+1,1,5,ink);
      box(x+2,y+6,1,4,ink); box(x+9,y+6,1,4,ink);
    }
    for (const [x,y] of [[24,60],[64,59],[233,60]]) {
      archedDoor(box,x,y,plaster("#b69277","#a08472"),ink,lit);
      for(let step=0;step<4;step++) {
        box(x-2-step,y+11+step,14+2*step,1,stone);
        box(x-3-step,y+11+step,1,2,ink);
      }
    }
    box(141,65,21,2,plaster("#b38a71","#a18173"));
    box(144,67,15,5,lit); box(150,67,1,5,ink);
  }
}

export function paintBenchmarkDetails(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason) {
  const night = light === "night";
  const p = {
    ink: night ? "#435d65" : "#526961", wood: night ? "#776c65" : "#896b57",
    stone: night ? "#c1bba8" : "#ede0bb", window: night ? "#edc37e" : "#94a9a0",
    leaves: night ? "#5d806e" : "#719867",
  };
  if (city === "Berlin") {
    // Chamfered bay, tall doors and stucco frames distinguish the two Altbau blocks.
    for (const [x, y] of [[60,30],[201,35]]) {
      box(x, y, 12, 34, p.stone);
      for (let floor = y + 4; floor < y + 29; floor += 8) {
        box(x + 2, floor, 8, 5, p.ink);
        box(x + 3, floor + 1, 2, 3, p.window);
        box(x + 7, floor + 1, 2, 3, p.window);
        box(x - 1, floor + 5, 14, 1, p.wood);
      }
    }
    box(193,64,18,3,"#779e92");
    box(198,65,2,1,p.stone); box(202,65,5,1,p.stone);
    box(194,67,16,6,p.ink); box(195,68,6,4,p.window); box(204,68,5,4,p.window);
    seasonalTree(box, 180, 73, season, p);
    bicycle(box, 227, 71, p);
    if (season === "summer") terrace(box, 247, 71, p);
  } else if (city === "Lisbon") {
    // Red suspension bridge seen beyond the hillside parapet.
    const red = night ? "#a78479" : "#b67665";
    box(114,64,39,1,red);
    for (const x of [119,145]) {
      box(x,57,1,10,red);
      box(x-1,59,3,1,red);
      if (night) box(x,57,1,1,p.window);
    }
    for (const [x,y] of [[122,59],[125,60],[128,61],[131,62],[134,61],[137,60],[140,59]]) box(x,y,2,1,red);
    for (const [x,y] of [[40,49],[156,42],[215,31]]) {
      box(x,y,12,1,p.ink); box(x,y-3,1,3,p.ink); box(x+11,y-3,1,3,p.ink);
      box(x+5,y-3,1,3,p.ink); box(x+2,y-2,3,1,season === "spring" ? "#d99197" : p.leaves);
    }
    terrace(box, 22, 72, p);
    for (const [x,y] of [[166,70],[207,61],[239,57]]) {
      box(x,y,6,2,p.leaves);
      box(x+2,y-2,4,2,season === "spring" ? "#d4958f" : "#8fa478");
    }
  } else if (city === "Kyoto") {
    seasonalTree(box, 112, 71, season, p, true);
    seasonalTree(box, 198, 71, season, p, true);
    box(46,57,27,3,p.wood);
    for (let x = 48; x < 72; x += 5) box(x,60,3,5,night ? "#e4bd7d" : "#849d85");
    for (const x of [47,76,210]) {
      box(x,60,1,7,p.ink);
      box(x-2,62,5,4,night ? "#c79a65" : p.wood);
      box(x-1,63,3,2,p.window);
    }
    box(89,74,7,1,p.stone); box(96,76,5,1,p.stone); box(103,77,5,1,p.stone);
  } else if (city === "Cape Town") {
    for (const [x,y,w,colour] of [[12,55,18,"#c28f92"],[43,52,19,"#a4a76f"],[75,57,17,"#77a4a4"]] as const) {
      box(x,y,w,2,colour);
      box(x+2,y+2,1,10,p.stone);
      box(x+w-4,y+2,1,10,p.stone);
      box(x+4,y+10,w-8,1,p.wood);
    }
    terrace(box, 153, 72, p);
    for (const [x,y] of [[181,75],[210,76],[243,75],[255,76]]) {
      box(x,y-3,1,5,p.leaves);box(x-3,y-1,7,2,p.leaves);box(x-2,y-3,5,2,"#8ba07b");
      if (season === "spring" || season === "summer") box(x-2,y-4,2,2,"#c48f87");
    }
    if (night) for (const [x,y,w] of [[182,83,10],[199,86,7],[211,82,9]]) box(x,y,w,1,"#a89f83");
  } else if (city === "New York") {
    for (const [x,y] of [[22,67],[66,67],[91,68],[235,68]]) {
      for (let step = 0; step < 4; step++) {
        box(x-step,y+step,8+step*2,1,p.stone);
        box(x-step,y+step+1,8+step*2,1,p.wood);
      }
      box(x+1,y-6,5,6,p.ink); box(x+2,y-5,3,2,p.window);
    }
    seasonalTree(box, 123, 75, season, p);
    seasonalTree(box, 180, 74, season, p);
    box(142,65,25,2,"#b3836e");
    box(145,67,19,6,p.ink); box(146,68,17,4,p.window);
    for (const x of [148,153,159]) box(x,70,3,2,"#c29b60");
    box(151,65,7,1,p.stone);
  }
}
