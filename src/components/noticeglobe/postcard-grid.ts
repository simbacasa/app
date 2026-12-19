import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

export const postcardWidth = 270;
export const postcardHeight = 90;
export const postcardCompactHeight = 60;
export const lionAsset = "/brand/mascot/lion-approved.png";
export const lionCell = { width: 40, height: 26 };
export const lionSize = { width: 60, height: 39 };
export const smallLionSize = { width: 52, height: 34 };
export const nativePixel = (value: number) => Math.round(value * 1.5);

/** Place the existing composition on the native grid before drawing finer detail. */
export function postcardComposition(box: PixelBox): PixelBox {
  return (x, y, width, height, colour) => box(
    nativePixel(x), nativePixel(y),
    nativePixel(x + width) - nativePixel(x),
    nativePixel(y + height) - nativePixel(y), colour,
  );
}

function line(box: PixelBox, ax: number, ay: number, bx: number, by: number, colour: string) {
  const count = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 0; i <= count; i++) {
    const t = count ? i / count : 0;
    box(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t), 1, 1, colour);
  }
}

function dome(box: PixelBox, x: number, y: number, radius: number, face: string, trim: string) {
  for (let row = 0; row <= radius; row++) {
    const half = Math.round(Math.sqrt(radius ** 2 - (radius - row) ** 2));
    box(x - half, y + row, 2 * half + 1, 1, row === radius ? trim : face);
    if (half > 4) box(x - half + 3, y + row, 1, 1, trim);
  }
}

function block(box: PixelBox, x: number, y: number, w: number, h: number, wall: string, ink: string, glass: string, trim: string) {
  box(x, y, w, h, wall);
  box(x - 1, y - 2, w + 2, 2, trim);
  for (let floor = y + 4; floor < y + h - 4; floor += 7) {
    for (let pane = x + 3; pane < x + w - 4; pane += 6) {
      box(pane, floor, 3, 4, ink);
      box(pane + 1, floor + 1, 1, 2, glass);
    }
    box(x + 2, floor + 5, w - 4, 1, trim);
  }
}

function leaves(box: PixelBox, x: number, y: number, season: PostcardSeason, ink: string, green: string, bloom: string | undefined) {
  box(x, y - 8, 2, 8, ink);
  for (const [dx, dy, size] of [[-5,-10,5], [0,-15,6], [4,-11,5], [-2,-8,7]]) {
    box(x + dx, y + dy, size, 4, season === "autumn" ? "#b48158" : green);
    if (bloom) box(x + dx + 1, y + dy, 2, 1, bloom);
  }
}

export function drawNativePostcard(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason, blossom?: { colour: string }) {
  const night = light === "night";
  const ink = night ? "#365159" : "#4d6864";
  const stone = night ? "#a99c87" : "#e4d1aa";
  const glass = night ? "#f2cd88" : "#8eaba8";
  const green = night ? "#597b66" : "#7f9d70";
  const bloom = blossom?.colour;
  switch (city) {
    case "Berlin":
      // The television tower's observation sphere and its continuous window band.
      dome(box, 163, 19, 8, stone, ink);
      for (let row = 1; row < 7; row++) box(156 + Math.floor(row / 2), 27 + row, 15 - 2 * Math.floor(row / 2), 1, stone);
      box(156, 26, 15, 2, glass);
      box(161, 34, 3, 14, ink);
      box(162, 8, 1, 12, ink);
      // The six-column portico, stepped entablature and quadriga.
      box(108, 40, 62, 3, stone); box(113, 37, 52, 3, stone);
      for (let x = 113; x <= 158; x += 9) { box(x, 44, 3, 15, stone); box(x - 1, 58, 5, 1, stone); }
      box(134, 34, 12, 3, ink);
      for (let x = 134; x < 147; x += 4) { box(x, 31, 2, 4, ink); box(x + 1, 30, 2, 1, ink); }
      for (const x of [190, 235]) {
        for (let y = 40; y < 62; y += 9) {
          box(x, y, 13, 1, ink); box(x, y - 3, 1, 3, ink); box(x + 12, y - 3, 1, 3, ink);
          box(x + 3, y - 2, 4, 2, bloom ?? green);
        }
      }
      break;
    case "Istanbul": {
      // The mosque sits on its own terrace behind the waterfront houses.
      const lead = night ? "#778b8f" : "#b79995";
      const shadow = night ? "#597b66" : "#77928a";
      box(98, 57, 78, 4, shadow);
      box(96, 61, 82, 3, shadow);
      box(94, 64, 86, 5, shadow);
      box(105, 56, 64, 1, stone);
      box(97, 63, 23, 1, night ? "#64877d" : "#abc8aa");
      box(156, 63, 20, 1, night ? "#64877d" : "#abc8aa");
      for (const [x, y] of [[104, 22], [167, 17]]) {
        box(x - 1, y + 7, 3, 54 - y - 7, stone);
        box(x + 1, y + 8, 1, 54 - y - 8, ink);
        box(x - 3, y + 15, 7, 2, ink);
        box(x - 2, y + 23, 5, 1, ink);
        box(x, y, 1, 7, ink);
        box(x - 1, y + 5, 3, 2, ink);
        box(x - 2, 53, 5, 3, stone);
      }
      box(112, 43, 48, 13, stone);
      box(113, 48, 46, 1, shadow);
      box(124, 34, 24, 13, stone);
      box(127, 40, 18, 1, shadow);
      dome(box, 136, 19, 14, lead, stone);
      box(136, 16, 1, 3, stone);
      dome(box, 117, 34, 7, lead, stone);
      dome(box, 155, 33, 7, lead, stone);
      for (const x of [116, 126, 145, 154]) {
        box(x, 50, 2, 4, night ? glass : shadow);
      }
      box(134, 49, 4, 7, shadow);
      for (const x of [202,210,217]) {
        box(x,64,3,3,"#a56349"); box(x-1,67,5,1,stone);
      }
      break;
    }
    case "Cape Town":
      // The cable links the lower station with the building at the plateau rim.
      line(box, 119, 57, 153, 28, ink);
      box(112, 55, 13, 5, stone); box(111, 54, 15, 1, ink);
      box(149, 24, 11, 5, stone); box(148, 23, 13, 1, ink);
      for (const [x,y,colour] of [[10,48,"#d4a3a8"],[42,46,"#b7b982"],[76,51,"#87adab"]] as const) {
        box(x,y,25,19,night ? "#8f8588" : colour);
        box(x-1,y-2,27,2,stone); box(x+3,y+5,5,8,glass);
        box(x+14,y+3,6,16,ink); box(x+13,y+1,8,2,stone);
        box(x+13,y+17,10,1,stone); box(x+11,y+19,13,1,stone);
      }
      leaves(box,222,75,season,ink,green,bloom);
      break;
    case "Singapore":
      // Three Marina Bay towers and the continuous SkyPark deck.
      for (const x of [105,124,143]) block(box,x,25,12,30,night?"#74919c":"#9ab6ba",ink,glass,stone);
      box(99,22,64,3,stone); box(105,20,50,2,green); box(156,24,10,1,stone);
      for (const [x,wall] of [[186,"#b18b83"],[207,"#b0a477"],[228,"#8ba69a"]] as const) {
        block(box,x,43,17,25,wall,ink,glass,stone);
        box(x+2,61,13,2,ink); box(x+3,63,2,4,stone); box(x+12,63,2,4,stone);
      }
      break;
    case "Seoul":
      box(139,15,2,25,ink); box(134,24,12,3,glass); box(137,27,6,4,stone);
      for (const [x,y,w] of [[14,53,44],[61,49,39],[174,54,49]]) {
        box(x+4,y,w-8,16,stone);
        for (let tier=0;tier<5;tier++) box(x+10-tier*2,y-5+tier,w-20+tier*4,1,ink);
        for (let col=x+8;col<x+w-9;col+=6) { box(col,y+5,1,9,ink); box(col+2,y+5,2,5,glass); }
        if(season==="winter") box(x+11,y-6,w-23,1,"#e4e6da");
      }
      leaves(box,116,69,season,ink,green,bloom);
      break;
    case "Los Angeles":
      line(box,117,43,122,29,stone); line(box,122,29,134,25,stone);
      dome(box,134,23,7,stone,ink);
      box(109,32,49,6,stone); box(110,36,47,1,ink);
      for (const [x,y] of [[15,59],[59,51],[232,53]]) {
        box(x,y,31,11,"#c39d7d"); line(box,x-3,y,x+12,y-7,ink); line(box,x+12,y-7,x+32,y,ink);
        box(x+7,y+3,7,5,glass); box(x+20,y+3,7,8,ink);
      }
      break;
    case "Dakar":
      for (const [x,y] of [[23,62],[181,65],[213,61]]) {
        box(x,y,21,2,"#b27866");
        for (let dx=0;dx<20;dx+=5) box(x+dx,y+2,2,2,stone);
        box(x+2,y+4,1,7,ink); box(x+18,y+4,1,7,ink);
      }
      // Painted pirogue on the visible shoreline.
      box(151,82,22,2,"#bd9360"); box(155,84,15,1,ink); box(152,82,5,1,"#ac705b");
      break;
    case "Nairobi":
      for (let y=22;y<55;y++) { box(123,y,14,1,y%3===0?ink:stone); box(131,y,1,1,glass); }
      box(118,20,24,2,stone); box(123,17,15,3,ink);
      for (const [x,y] of [[37,70],[201,70]]) {
        line(box,x,y,x-5,y-13,ink);
        box(x-14,y-14,24,3,green); box(x-9,y-17,17,4,green); box(x-5,y-18,8,2,green);
      }
      box(184,74,26,6,"#a4886e"); box(186,72,19,3,glass); box(189,79,3,2,ink); box(203,79,3,2,ink);
      break;
    case "Honolulu":
      // Reinforce the crater profile and give the beach its own layered shore.
      line(box,144,48,202,31,stone); line(box,202,31,252,48,green);
      for (let x=96;x<258;x+=12) box(x,80+Math.floor(x/36)%3,7,1,stone);
      for (const x of [23,73,230]) {
        line(box,x,71,x+5,54,ink);
        for (const dx of [-11,-4,8,12]) line(box,x+5,54,x+dx,58-Number(dx<0)*4,green);
      }
      box(191,69,18,1,ink); box(196,67,12,2,"#ca986b");
      break;
    case "Lima":
      for (let y=27;y<59;y+=5) box(143,y,10,4,y%10===7?stone:ink);
      box(141,26,14,2,stone); box(144,22,8,4,glass);
      for (let x=4;x<104;x+=11) {
        const y=70-Math.floor(x/16);
        box(x,y,10,3,"#ad8e75"); box(x+2,y+3,7,1,stone);
      }
      for (const x of [178,214]) {
        box(x,52,24,14,"#ad987f"); box(x-1,51,26,1,stone);
        box(x+5,55,14,5,ink); box(x+8,56,1,3,glass); box(x+15,56,1,3,glass);
      }
      break;
    case "Reykjavík":
      for (const [x,y,colour] of [[19,58,"#ac7973"],[60,60,"#728e9c"],[190,55,"#a8a16e"]] as const) {
        block(box,x,y,21,12,colour,ink,glass,stone);
        for(let dx=2;dx<21;dx+=3) box(x+dx,y+2,1,8,ink);
        line(box,x-2,y,x+9,y-8,season==="winter"?"#e6e9df":ink); line(box,x+9,y-8,x+22,y,ink);
      }
      break;
    case "Marrakech":
      box(122,24,10,30,"#b99879"); box(121,23,12,2,stone);
      box(124,18,6,5,"#b99879"); box(126,15,2,3,stone);
      for (let x=124;x<131;x+=3) box(x,28,1,9,ink);
      for (const [x,colour] of [[35,"#a77c74"],[62,"#c29d79"],[191,"#a68b70"]] as const) {
        box(x,55,24,16,colour); dome(box,x+12,57,6,ink,stone);
        box(x+6,63,13,7,ink); box(x+9,63,1,6,glass);
        for (let dx=5;dx<21;dx+=4) box(x+dx,55,2,1,stone);
      }
      break;
    case "Santiago":
      for (const [x,y,w] of [[55,24,54],[113,29,40]]) {
        line(box,x,y+12,x+Math.floor(w/2),y,stone); line(box,x+Math.floor(w/2),y,x+w,y+15,stone);
        if(season==="winter") line(box,x+12,y+7,x+Math.floor(w/2),y,"#e6e9df");
      }
      box(170,12,14,48,"#91aaae"); box(170,12,14,2,stone);
      for(let y=17;y<53;y+=4) { box(174,y,8,1,glass); box(181,y,1,2,ink); }
      leaves(box,79,72,season,ink,green,bloom); leaves(box,226,73,season,ink,green,bloom);
      break;
    case "Auckland":
      box(167,7,1,17,ink); box(163,25,9,3,glass); box(164,28,7,2,stone); box(166,30,3,28,ink);
      for (const [x,y] of [[15,60],[49,59],[206,57]]) {
        box(x,y,26,13,stone); line(box,x-2,y,x+10,y-7,ink); line(box,x+10,y-7,x+27,y,ink);
        for(let offset=2;offset<12;offset+=3) box(x+1,y+offset,23,1,"#a8aa8d");
        box(x+8,y+5,6,4,glass); box(x+19,y+6,4,7,ink);
      }
      line(box,126,82,126,70,stone); line(box,126,70,135,81,stone); box(121,83,18,2,ink);
      break;
    case "Mexico City":
      dome(box,125,24,12,night?"#a88464":"#c88a5c",stone); box(123,18,3,6,ink);
      for (const x of [86,101,114,133,148,160]) {
        box(x,48,3,10,stone); box(x-1,46,5,2,glass);
      }
      leaves(box,40,70,season,ink,green,bloom); leaves(box,195,70,season,ink,green,bloom);
      box(217,70,18,2,"#ad7668"); box(219,72,1,7,ink); box(232,72,1,7,ink);
      break;
    case "Hamburg":
      for (let x=148;x<215;x+=4) box(x,50,1,7,glass);
      for (let x=143;x<212;x+=7) box(x,61,4,1,"#a37363");
      line(box,22,67,48,54,ink); line(box,48,54,68,64,ink);
      break;
    case "Munich":
      for (const [x,y] of [[117,18],[140,12]]) {
        dome(box,x,y,10,night?"#738786":"#7d9a85",stone);
        box(x-1,y-4,2,4,ink); box(x-4,y+12,9,1,glass);
      }
      break;
    case "Paris":
      for (let x=34;x<80;x+=9) {
        box(x,45,5,2,stone); box(x+1,47,3,4,ink); box(x+2,49,1,2,glass);
      }
      for (let x=190;x<222;x+=8) {
        box(x,70,6,1,stone); box(x+2,71,1,5,ink); box(x+1,68,2,1,"#b78964");
      }
      break;
    case "London":
      dome(box,146,25,5,glass,stone); box(146,27,1,3,ink); box(146,30,3,1,ink);
      for (const x of [25,63,193,221]) {
        box(x,52,15,1,stone); box(x+1,53,4,9,ink); box(x+3,55,1,5,glass);
        box(x+10,57,1,4,glass); box(x+9,61,4,1,stone);
      }
      break;
    case "Amsterdam":
      for (const [x,y] of [[34,51],[69,48],[181,49],[222,52]]) {
        for(let tread=0;tread<4;tread++) box(x+tread*2,y-tread*2,4,2,stone);
        box(x+8,y+5,3,5,glass); box(x+7,y+11,5,1,stone);
      }
      for (let x=171;x<205;x+=6) box(x,76,1,2,bloom ?? green);
      break;
    case "Copenhagen":
      for (let y=16;y<38;y+=4) { box(143-(y%3),y,5,1,stone); box(147,y+1,1,1,glass); }
      for (const x of [31,79,181,219]) {
        box(x,56,17,1,stone); box(x+3,57,4,5,glass); box(x+10,57,4,5,glass);
        box(x+4,58,1,4,ink); box(x+11,58,1,4,ink);
      }
      break;
    case "Lisbon":
      for (const [x,y] of [[34,52],[206,43]]) {
        for(let row=0;row<8;row++) for(let col=0;col<13;col++) {
          if((row+col)%3===0) box(x+col,y+row,1,1,night?"#a2b3b0":"#5f8c9a");
        }
      }
      line(box,88,77,124,70,stone); line(box,91,79,126,72,ink);
      break;
    case "Barcelona":
      for (const [x,y] of [[74,55],[182,58],[215,54]]) {
        box(x,y,13,1,ink); box(x,y-4,1,4,ink); box(x+12,y-4,1,4,ink);
        for(let rung=2;rung<13;rung+=3) box(x+rung,y-3,1,3,ink);
        box(x+4,y-2,4,2,bloom ?? green);
      }
      break;
    case "Rome":
      for (const [x,y] of [[100,39],[125,36],[152,42]]) {
        for(let arch=0;arch<3;arch++) {
          const left=x+arch*6; box(left+1,y,3,1,stone); box(left,y+1,5,1,stone); box(left,y+2,1,4,stone);
        }
      }
      box(203,70,15,2,"#b28170"); box(206,66,2,3,glass); box(212,66,2,3,glass);
      break;
    case "Tokyo":
      for (const [x,y] of [[61,52],[84,49],[208,47]]) {
        box(x,y,5,8,ink); box(x+1,y+1,3,5,glass); box(x+1,y+7,2,1,"#b68476");
      }
      leaves(box,184,73,season,ink,green,bloom);
      break;
    case "Bangkok":
      for (const [x,y] of [[137,43],[158,31],[177,44]]) {
        for(let tier=0;tier<4;tier++) box(x-tier,y+tier*4,2*tier+1,1,glass);
      }
      box(175,77,28,2,stone); box(184,75,12,2,"#b88462"); box(189,71,1,4,ink);
      break;
    case "Bali":
      for (const [x,y] of [[44,55],[69,50],[94,45]]) {
        line(box,x,y,x+29,y-4,green); line(box,x+3,y+2,x+30,y-2,stone);
      }
      for (let layer=0;layer<4;layer++) box(185-layer*2,47+layer*3,5+layer*4,1,ink);
      break;
    case "New York":
      for (const x of [36,223]) {
        for(let y=43;y<65;y+=7) {
          box(x,y,11,1,ink); box(x+2,y-2,1,2,ink); box(x+9,y-2,1,2,ink);
          line(box,x+2,y,x+8,y+6,ink);
        }
      }
      for(let x=112;x<145;x+=5) box(x,79,3,1,stone);
      break;
    case "Rio":
      for(let x=122;x<262;x+=4) {
        const y=81+Math.round(2*Math.sin(x/8)); box(x,y,4,1,ink);
      }
      box(214,70,17,1,stone); box(220,67,3,3,green);
      break;
    case "Buenos Aires":
      for(const x of [38,203]) {
        box(x,57,17,1,ink); box(x-1,58,19,1,stone);
        for(let dx=1;dx<17;dx+=3) box(x+dx,58,1,3,ink);
        box(x+3,65,11,1,stone); box(x+8,66,1,5,ink);
      }
      break;
    case "Kyoto":
      for(const x of [51,209]) {
        box(x,54,15,1,ink); box(x+1,55,13,1,stone);
        box(x+3,56,8,6,ink); box(x+5,57,4,3,glass);
      }
      leaves(box,181,73,season,ink,green,bloom);
      break;
    case "Naples":
      for(const x of [42,217]) {
        box(x,56,13,1,ink);
        for(let dx=0;dx<13;dx+=4) box(x+dx,53,1,3,ink);
        box(x+1,57,11,1,stone);
      }
      line(box,57,46,74,43,stone); box(65,46,4,3,"#b88878");
      break;
    case "Sydney":
      for(let x=108;x<226;x+=13) box(x,75+x%3,6,1,glass);
      break;
    case "Vancouver":
      for(const x of [111,126,141,156]) {
        line(box,x,47,x+8,36,stone); line(box,x+8,36,x+12,48,glass);
      }
      for(const [x,y] of [[19,66],[50,64],[232,70]]) {
        for(let row=0;row<7;row++) box(x-row,y-12+row,2*row+1,1,green);
        box(x-1,y-5,3,5,ink);
      }
      break;
    case "Mumbai":
      for(const x of [123,138,154,168]) {
        box(x,39,2,16,stone); box(x-1,38,4,1,ink); box(x-1,55,4,1,glass);
      }
      box(181,74,16,3,ink); box(184,71,8,3,"#bc9961"); box(183,77,2,2,ink); box(192,77,2,2,ink);
      break;
    default:
      break;
  }
}

export function drawNativePostcardMotion(box: PixelBox, city: CityArtwork, light: PostcardLight, elapsed: number, previous = false) {
  const night = light === "night";
  const phase = (elapsed % 10_000) / 10_000;
  const accent = night ? "#e5c28a" : "#eee0bf";
  if (city === "Istanbul") {
    const x = 10 + Math.floor(52 * phase);
    box(x, 82, 24, 2, "#e5d6b7"); box(x+3,78,17,4,"#e5d6b7"); box(x+4,79,15,1,"#52767d");
    box(x+12,76,3,2,"#8d6364"); box(x+1,84,20,1,"#557777");
    if (phase > .12 && phase < .62) {
      const gull = 165 + Math.floor(84 * phase);
      const wing = Math.floor(elapsed / 220) % 2;
      box(gull,35-wing,2,1,accent); box(gull+2,36,1,1,accent); box(gull+3,35-wing,2,1,accent);
    }
  } else if (city === "Cape Town") {
    const progress = previous ? phase : (1 - Math.cos((elapsed % 18_000) * Math.PI / 9000)) / 2;
    const x = 119 + Math.round(34 * progress);
    const y = 57 - Math.round(29 * progress);
    box(x,y,1,3,"#496461"); box(x-3,y+3,7,4,"#bb9075"); box(x-2,y+4,5,1,accent);
    const wave = Math.floor(24 * phase);
    box(194+wave,83,10,1,accent); box(220+wave,85,11,1,accent);
  } else if (city === "Singapore" || city === "Auckland" || city === "Honolulu" || city === "Lima" || city === "Dakar") {
    const x = 122 + Math.floor(86 * phase);
    box(x,83,5,1,accent); box(x+13,86,8,1,accent);
  } else if (city === "Seoul" || city === "Marrakech" || city === "Mexico City") {
    if (phase > .2 && phase < .5) {
      const x = city === "Seoul" ? 188 : city === "Marrakech" ? 78 : 228;
      const rise = Math.round((phase - .2) * 17);
      box(x + rise % 2,67-rise,1,2,accent);
    }
  }
}
