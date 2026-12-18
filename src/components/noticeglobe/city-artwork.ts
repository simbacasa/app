import { paintPostcardSky, type PostcardSky } from "./postcard-sky";
import { paintTargetedFinishes } from "./targeted-finishes";
import { collectionFinishes, paintCollectionDetails } from "./collection-details";
import { paintBenchmarkDetails, paintReferenceFinishes } from "./benchmark-details";
import { paintPostcardMoon } from "./city-life";
import { hasDedicatedComposition, paintDedicatedComposition, paintNeighbourhoodIdentity } from "./place-compositions";
import { drawNativePostcard, postcardComposition } from "./postcard-grid";
import type { PixelBox } from "./city-cultural-art";
import { drawReferenceScene, isReferenceScene } from "./reference-scenes";
import { drawLocalRoof, drawLocalWindow } from "./neighbourhood-details";
import { drawFeaturedForeground, drawFeaturedLandmark, postcardBloom } from "./featured-art";
import { drawLocalLife, drawTerrain, drawTwilightSky, type PostcardLight, type PostcardSeason } from "./postcard-world";
import { drawCitySkyline, drawCulturalDetails } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";

type Facade = [x: number, y: number, width: number, style: "gable" | "flat" | "balcony" | "step"];
const streets: Partial<Record<CityArtwork, Facade[]>> = {
  Rome: [[6,30,24,"balcony"],[33,24,24,"gable"],[130,27,19,"balcony"],[152,32,25,"gable"]],
  "Los Angeles": [[3,34,32,"gable"],[39,33,19,"flat"],[124,34,24,"flat"],[153,32,22,"gable"]],
  Vancouver: [[4,30,26,"gable"],[37,33,23,"gable"],[119,22,17,"flat"],[144,18,16,"flat"],[164,30,13,"gable"]],
  Honolulu: [[5,34,27,"gable"],[39,33,18,"flat"],[68,28,21,"flat"],[147,34,27,"gable"]],
  Lima: [[9,28,29,"balcony"],[42,24,31,"balcony"],[116,33,23,"flat"],[143,29,30,"balcony"]],
  Santiago: [[5,31,24,"gable"],[35,27,19,"balcony"],[66,32,28,"gable"],[135,21,17,"flat"],[156,26,23,"balcony"]],
  Dakar: [[3,31,26,"flat"],[36,27,26,"balcony"],[116,29,23,"flat"],[148,25,26,"flat"]],
  Nairobi: [[6,30,24,"gable"],[38,23,24,"flat"],[100,28,29,"balcony"],[143,30,32,"gable"]],
  Mumbai: [[3,21,31,"balcony"],[39,25,26,"balcony"],[125,30,24,"gable"],[153,19,25,"balcony"]],
  Auckland: [[4,34,26,"gable"],[32,31,24,"gable"],[65,32,21,"gable"],[133,24,18,"flat"],[155,29,21,"gable"]],
  Hamburg: [[2,19,23,"step"],[27,16,27,"step"],[57,21,24,"gable"],[135,22,22,"step"],[158,17,21,"step"]],
  Munich: [[5,25,27,"gable"],[37,29,25,"gable"],[106,30,27,"balcony"],[144,22,33,"gable"]],
  Bali: [[8,33,26,"gable"],[43,36,22,"gable"],[123,33,23,"gable"],[150,31,25,"gable"]],
  "New York": [[4,28,21,"balcony"],[27,23,23,"balcony"],[56,12,22,"step"],[85,17,18,"flat"],[132,15,12,"step"],[147,26,28,"balcony"]],
  "Cape Town": [[6,30,19,"flat"],[29,28,18,"flat"],[51,31,20,"flat"],[123,33,23,"gable"],[150,27,24,"flat"]],
  Marrakech: [[1,25,33,"flat"],[36,32,28,"flat"],[70,34,27,"flat"],[139,21,39,"flat"]],
  Porto: [[7,28,20,"gable"],[30,25,17,"gable"],[50,21,19,"balcony"],[72,16,19,"gable"],[147,34,25,"gable"]],
  Sydney: [[8,27,27,"balcony"],[40,30,23,"gable"],[134,29,25,"gable"],[160,35,18,"flat"]],
  Bangkok: [[4,28,26,"flat"],[40,23,20,"gable"],[65,34,25,"flat"],[134,25,19,"gable"],[155,23,24,"flat"]],
  Singapore: [[4,14,18,"flat"],[26,21,20,"flat"],[59,30,27,"balcony"],[88,29,22,"balcony"],[146,25,28,"balcony"]],
  "Mexico City": [[6,30,26,"flat"],[43,36,26,"flat"],[78,34,25,"flat"],[153,32,24,"flat"]],
  "Buenos Aires": [[4,20,30,"balcony"],[36,23,22,"balcony"],[64,32,23,"flat"],[134,20,28,"balcony"],[165,25,14,"flat"]],
  Seoul: [[5,28,30,"gable"],[38,31,31,"gable"],[78,34,23,"flat"],[144,27,33,"gable"]],
  Vienna: [[4,24,32,"balcony"],[39,17,28,"step"],[123,20,32,"balcony"],[158,29,21,"flat"]],
  Budapest: [[1,28,26,"balcony"],[30,24,27,"gable"],[122,30,26,"balcony"],[152,23,26,"gable"]],
  Stockholm: [[12,23,21,"gable"],[36,18,18,"step"],[58,21,18,"gable"],[80,26,22,"step"],[148,31,25,"gable"]],
  Oslo: [[5,32,25,"gable"],[39,26,21,"gable"],[139,33,19,"gable"],[160,29,19,"gable"]],
  Helsinki: [[6,29,32,"flat"],[42,24,30,"balcony"],[140,30,35,"flat"]],
  Zurich: [[4,21,27,"gable"],[34,26,24,"gable"],[74,30,23,"gable"],[147,25,29,"gable"]],
};

/** Shared low-resolution shapes keep façades and landmarks on a single pixel grid. */
export function drawNeighbourhood(box: PixelBox, city: CityArtwork, lightLevel: PostcardLight, landmark: boolean, seed: number, world: Parameters<typeof drawTerrain>[1], season: PostcardSeason, bloom?: ReturnType<typeof postcardBloom>, previous = false, atmosphere?: PostcardSky) {
  if (landmark && isReferenceScene(city)) {
    drawReferenceScene(box, city, lightLevel, season, Boolean(bloom), atmosphere);
    return;
  }
  const night = lightLevel === "night";
  const sky = night ? "#456577" : lightLevel === "evening" ? "#d9bdb0" : lightLevel === "morning" ? "#c9dbd8" : "#acd5dd";
  const line = "#3e6763", wall = night ? "#8ca097" : "#ded3ae";
  const cream = night ? "#c1b196" : "#f2e7c9";
  const light = night ? "#ffcc7c" : "#83aaa7";
  const roof = night ? "#527572" : "#77928a";
  const sage = night ? "#64877d" : "#abc8aa";
  if (atmosphere) paintPostcardSky(box, 180, 60, 33, atmosphere);
  else { box(0,0,180,60,sky); drawTwilightSky(box, lightLevel); }
  for (const [x,y] of [[15,11],[48,7],[73,14],[115,9],[153,6],[170,17]]) {
    if (night) box(x,y,1,1,"#e8d4a0");
    else if (x%2===1) {box(x,y,14,2,atmosphere?.cloudEdge ?? "#d4e5e2");box(x+4,y-2,7,2,atmosphere?.cloud ?? "#d4e5e2")}
  }
  if (night) {
    paintPostcardMoon(box, 134 + seed % 27, 6 + seed % 4);
  } else if (lightLevel === "morning" || lightLevel === "evening") {
    box(20, 12, 8, 5, "#f2d394"); box(22, 10, 4, 9, "#f2d394");
  }
  if (landmark && hasDedicatedComposition(city)) return;
  box(0,43,180,17,sage);
  drawTerrain(box, world, landmark && city === "Cape Town" && !previous ? "summer" : season, night, landmark && Boolean(collectionFinishes[city]));
  function facade(x: number, y: number, w: number, style: "gable" | "flat" | "balcony" | "step", color: string) {
    box(x,y,w,46-y,line);box(x+1,y+1,w-2,45-y,color);
    const facadeInks = { line, roof, cream, gold: light, wall: color };
    if (drawLocalRoof(box, city, x, y, w, style, facadeInks)) {
      // Local roofline already painted against the skyline.
    } else if (style === "step") {
      box(x+3,y-2,w-6,2,roof);box(x+6,y-4,w-12,2,roof);box(x+9,y-6,w-18,2,roof);
    } else if(style==="gable") {
      for(let i=0;i<5;i++) box(x+3+i*2,y-i-1,w-6-i*4,1,roof);
    } else {
      box(x-1,y-2,w+2,2,roof);
      if(style==="balcony") for(let b=0;b<w;b+=3) box(x+b,y-3,1,1,line);
    }
    if (season === "winter" && world.snow) box(x, y - 2, w, 1, night ? "#bbcbd0" : "#e8efe7");
    for(let row=y+4;row<39;row+=7) for(let col=x+4;col<x+w-5;col+=7) {
      const windowLight = night && (col+row)%3===0 ? sky : light;
      if (!drawLocalWindow(box, city, col, row, windowLight, facadeInks)) {
        box(col,row,4,5,line); box(col+1,row+1,2,3,windowLight);
      }
      if (row > 26 && season === "spring" && world.climate !== "desert" && world.climate !== "tropical" && (col+x)%3 !== 0) {
        box(col-1,row+5,6,1,night?"#a58a70":"#aa8462");
        box(col,row+4,4,1,night?"#9fac79":"#89a86f");
        box(col+1,row+3,1,1,night?"#d8bc89":bloom?.colour ?? "#e4b7a5");
      }
      if (style === "balcony") {
        box(col-1,row+4,6,1,line);box(col-1,row+5,6,1,cream);
        if (city === "Barcelona") { box(col-1,row+1,1,3,roof); box(col+4,row+1,1,3,roof); }
      }
    }
    box(x+Math.floor(w/2)-2,39,4,7,line);
  }
  const palette = [cream, wall, sage, night ? "#9a8d83" : "#c99f85"];
  const variation = (index: number) => seed >>> (index * 4) & 3;
  const waterfront = city === "Amsterdam" || (landmark && ["Copenhagen", "Istanbul", "Coastal", "Rio"].includes(city));
  function water() {
    box(0, 53, 180, 7, night ? "#507b84" : "#8fbec7");
    for (let x = 5; x < 180; x += 16) box(x, 55 + x % 3, 6, 1, sky);
  }
  const inks = { outline: line, cream, distance: roof, sage, sky, night };
  if (landmark) { drawCitySkyline(box, city, inks); drawFeaturedLandmark(box, city, lightLevel); }
  const localStreet = streets[city];
  // Leave the bay, park or hillside visible instead of filling the skyline
  // with the same four façades.
  const openLots: Partial<Record<CityArtwork, readonly number[]>> = {
    "Los Angeles": [1], Vancouver: [2], Honolulu: [1, 2], Lima: [2],
    Santiago: [2], Dakar: [1, 2], Nairobi: [1, 2], Mumbai: [2], Auckland: [2, 3],
    "Cape Town": [3], Marrakech: [2], Sydney: [1, 2], Bangkok: [2],
    Singapore: [1], "Mexico City": [2], "Buenos Aires": [2], Seoul: [2],
  };
  if (localStreet) {
    localStreet.forEach(([x, y, width, style], i) => {
      if (!landmark || !openLots[city]?.includes(i)) facade(x, y, width, style, i % 2 && !night ? world.accent : palette[i % palette.length]);
    });
    if (city === "Bali") {
      for (let tier = 0; tier < 4; tier++) {
        box(91 - tier * 3, 16 + tier * 6, 8 + tier * 6, 2, line);
        box(93, 18 + tier * 6, 4, 4, wall);
      }
      for (let row = 0; row < 3; row++) box(2 + row * 9, 47 + row * 3, 26 + row * 7, 1, sage);
    } else if (city === "Munich") {
      for (const x of [70, 87]) {
        box(x, 18, 8, 24, wall); box(x - 1, 15, 10, 4, roof); box(x + 1, 12, 6, 3, roof);
      }
    } else if (city === "Sydney") {
      for (const [x, y, width] of [[76,31,18],[89,24,22],[103,30,16]]) {
        for (let row = 0; row < 7; row++) box(x - row, y + row, Math.min(width, 3 + row * 2), 1, cream);
      }
      box(65,39,59,2,line);
    } else if (city === "Porto") {
      for (let x = 95; x < 147; x += 2) {
        const rise = Math.round((1 - ((x - 121) / 26) ** 2) * 9);
        box(x, 41 - rise, 2, 1, line); box(x, 31, 2, 1, line);
        if (x % 5 === 0) box(x, 32, 1, 8 - rise / 2, roof);
      }
    } else if (city === "Helsinki" || city === "Budapest") {
      box(81,30,50,12,cream); box(99,24,14,6,roof); box(102,20,8,4,roof);
      for (let x = 85; x < 127; x += 6) box(x,33,2,7,line);
    }
  } else if(city==="Berlin"){
    facade(3,23,28,"flat",cream);facade(33,18,26,"balcony",wall);
    facade(121,19,25,"balcony",cream);facade(148,24,29,"gable",wall);
    box(68,23,45,19,line);box(70,25,41,17,cream);
    for(let x=73;x<111;x+=7) box(x,29,3,12,line);
    box(66,22,49,3,roof);box(76,19,29,3,cream);box(88,16,6,3,line);box(86,15,10,1,line);
  } else if(city==="Barcelona"){
    facade(7,23,29,"balcony",cream);facade(37,18,32,"balcony","#c6ab83");
    facade(73,35,29,"balcony",wall);facade(106,20,30,"balcony",cream);facade(137,24,35,"balcony",sage);
    box(67,43,43,3,line);box(75,41,3,3,sage);box(99,41,3,3,sage);
  } else if(city==="Amsterdam"){
    const canalHouses = [[3,21,21],[26,15,20],[49,23,18],[113,19,20],[135,13,19],[156,23,21]];
    canalHouses.forEach(([x,y,w],i)=>facade(x,y,w,i%3===0?"step":"gable",[wall,cream,sage][i%3]));
    box(73,40,34,11,night?"#507b84":"#8fbec7");
    for(let x=76;x<103;x+=9) box(x,44+x%3,6,1,sky);
    box(0,52,180,8,night?"#507b84":"#8fbec7");
    for(let x=5;x<180;x+=16)box(x,55+x%3,6,1,sky);
    box(62,49,55,2,line);box(70,47,39,2,line);box(76,45,27,2,line);
    box(78,46,23,1,cream);box(72,48,35,1,cream);box(65,50,48,1,cream);
    box(79,51,21,4,night?"#507b84":"#8fbec7");box(83,50,13,1,night?"#507b84":"#8fbec7");
  } else if (city === "Paris" || city === "London") {
    const roofStyle = city === "Paris" ? "step" : "gable";
    [4, 33, 62, 105, 130, 155].forEach((x, i) =>
      facade(x, 21 + variation(i), 23, roofStyle, city === "London" ? palette[i % 2 + 1] : cream));
  } else if (city === "Tokyo") {
    facade(5, 15, 27, "flat", sage);
    facade(37, 25, 30, "flat", cream);
    facade(73, 21, 28, "flat", wall);
    facade(134, 27, 21, "gable", cream);
    facade(159, 17, 18, "flat", sage);
    box(6, 12, 8, 3, roof);
    box(78, 18, 12, 3, roof);
  } else if (city === "Naples") {
    facade(4, 17, 29, "balcony", palette[3]);
    facade(35, 23, 24, "balcony", cream);
    facade(62, 31, 31, "flat", wall);
    facade(121, 27, 24, "balcony", sage);
    facade(147, 20, 29, "balcony", palette[3]);
  } else if (city === "Rio") {
    facade(6, 32, 18, "flat", cream);
    facade(28, 27, 20, "flat", palette[3]);
    facade(49, 30, 21, "flat", wall);
    facade(148, 33, 18, "flat", cream);
    box(71,38,38,5,night?"#628698":"#86b7c5");
    for(let x=74;x<108;x+=9) box(x,40+x%3,5,1,sky);
    for (const x of [9, 134, 168]) {
      box(x + 4, 33, 2, 13, line);
      box(x, 32, 12, 1, roof);
      box(x - 2, 34, 3, 1, roof);
      box(x + 11, 34, 3, 1, roof);
      box(x + 2, 30, 8, 1, roof);
      box(x + 4, 28, 4, 2, roof);
    }
  } else if (city === "Lisbon") {
    facade(7, 35, 18, "gable", cream);
    facade(35, 27, 24, "balcony", sage);
    facade(69, 26, 19, "gable", wall);
    facade(92, 18, 25, "balcony", palette[3]);
    facade(122, 14, 25, "gable", cream);
    facade(150, 11, 25, "balcony", wall);
    for(let row=0;row<8;row++){
      box(9+row*4,50-row,20,1,roof);
      box(36+row*5,47-row,17,1,cream);
    }
  } else if (city === "Village") {
    facade(18, 29, 29, "gable", cream);
    facade(72, 31, 27, "gable", palette[3]);
    facade(128, 24, 31, "gable", wall);
    for (const x of [5, 55, 107, 166]) {
      box(x + 4, 37, 2, 9, line);
      box(x, 32, 9, 7, roof);
      box(x + 2, 29, 6, 3, sage);
    }
    for (let x = 56; x < 104; x += 8) box(x, 45, 5, 1, sage);
  } else if (city === "Istanbul" && landmark) {
    // Two waterfront groups frame the open hillside below the mosque.
    facade(4, 25, 21, "flat", palette[0]);
    facade(27, 21, 19, "flat", palette[1]);
    facade(48, 32, 14, "flat", palette[2]);
    facade(122, 34, 15, "flat", palette[3]);
    facade(140, 27, 16, "flat", palette[0]);
    facade(158, 23, 18, "flat", palette[1]);
  } else if (city === "Reykjavík" && landmark) {
    // The street opens toward Hallgrímskirkja above the low roofs.
    facade(4, 25, 22, "gable", palette[0]);
    facade(29, 22, 19, "gable", palette[1]);
    facade(49, 34, 16, "gable", palette[2]);
    facade(118, 34, 18, "gable", palette[2]);
    facade(139, 26, 17, "gable", palette[3]);
    facade(159, 24, 19, "gable", palette[0]);
  } else if (city === "Copenhagen" || city === "Istanbul" || city === "Reykjavík" || city === "Coastal" || city === "Kyoto") {
    [4, 34, 64, 108, 135, 156].forEach((x, i) => {
      const height = 22 + variation(i) * 2;
      if (city === "Kyoto") {
        facade(x, height + 5, 21, "gable", wall);
        box(x - 1, height + 6, 23, 2, line);
        box(x + 3, height + 11, 15, 1, roof);
      } else {
        const roofStyle = city === "Istanbul" ? "flat" : "gable";
        facade(x, height, 21, roofStyle, palette[(i + variation(i)) % palette.length]);
      }
    });
  } else {
    facade(11,26 + variation(0),28,"gable",cream);facade(48,21 + variation(1),30,"flat",palette[variation(2)]);
    facade(103,21 + variation(3),27,"gable",palette[variation(4)]);facade(141,25,29,"flat",cream);
    for(const x of [3,89,133,173]) {box(x+2,37,2,9,line);box(x,34,6,6,roof);box(x+1,32,4,2,roof)}
  }
  box(0,46,180,1,line);
  if(city!=="Amsterdam") box(0,47,180,13,night?"#939e8f":"#d6cdb1");
  if (city !== "Amsterdam") {
    box(0,47,180,5,cream);
    for(let x=7;x<180;x+=15) box(x,51,1,1,roof);
    box(0,56,180,4,sage);
  }
  if (waterfront && city !== "Amsterdam") water();
  if (landmark) drawCulturalDetails(box, city, inks);
  drawLocalLife(box, world, season, lightLevel, seed);
  if (landmark) drawFeaturedForeground(box, city, lightLevel, season, bloom);
  if (night && landmark) {
    for (const x of [22 + seed % 10, 108 + seed % 8, 164]) {
      box(x, 42, 1, 7, "#556d68"); box(x-1, 40, 3, 2, "#f0ca83");
      box(x-1, 49, 3, 1, "#b8ab85");
    }
  }
}

/** Shared static artwork for the live canvas and print export. */
export function drawPostcardArtwork(box: PixelBox, city: CityArtwork, light: PostcardLight, landmark: boolean, seed: number, world: Parameters<typeof drawTerrain>[1], season: PostcardSeason, bloom?: ReturnType<typeof postcardBloom>, previous = false, atmosphere?: PostcardSky) {
  drawNeighbourhood(postcardComposition(box), city, light, landmark, seed, world, season, bloom, false, atmosphere);
  if (!landmark) return;
  if (hasDedicatedComposition(city)) {
    paintDedicatedComposition(box, city, light, season);
    paintBenchmarkDetails(box, city, light, season);
    if (!previous) {
      paintReferenceFinishes(box, city, light, season);
      paintCollectionDetails(box, city, light, season);
      paintTargetedFinishes(box, city, light, season);
    }
    return;
  }
  drawNativePostcard(box, city, light, season, bloom);
  paintNeighbourhoodIdentity(box, city, light, season, bloom);
  paintBenchmarkDetails(box, city, light, season);
  if (!previous) {
    paintReferenceFinishes(box, city, light, season);
    paintCollectionDetails(box, city, light, season);
    paintTargetedFinishes(box, city, light, season);
  }
}
