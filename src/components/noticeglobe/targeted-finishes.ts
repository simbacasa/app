import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Paint = { box: PixelBox; night: boolean; ink: string; stone: string; glass: string; shade: string; season: PostcardSeason };

function line(box: PixelBox, x: number, y: number, endX: number, endY: number, colour: string) {
  const count = Math.max(Math.abs(endX - x), Math.abs(endY - y));
  for (let n = 0; n <= count; n++) {
    const t = count ? n / count : 0;
    box(Math.round(x + (endX - x) * t), Math.round(y + (endY - y) * t), 1, 1, colour);
  }
}

function dome(box: PixelBox, x: number, y: number, w: number, h: number, colour: string) {
  for (let row = 0; row < h; row++) {
    const half = Math.round(w / 2 * Math.sqrt(1 - (1 - (row + 1) / h) ** 2));
    box(x - half, y + row, 2 * half + 1, 1, colour);
  }
}

function window(p: Paint, x: number, y: number, w: number, h: number) {
  p.box(x, y, w, h, p.ink);
  p.box(x + 1, y + 1, w - 2, h - 2, p.glass);
}

function balcony(p: Paint, x: number, y: number, w: number, timber = false) {
  const { box, ink, stone } = p;
  if (timber) box(x, y - 1, w, 2, stone);
  for (let d = 0; d < w; d += 3) box(x + d, y, 1, 4, ink);
  box(x, y + 4, w, 1, stone);
}

function skyline(p: Paint, x: number, y: number, w: number, base: number, tint: string) {
  p.box(x, y, w, base - y, tint);
  p.box(x, y, w, 1, p.stone);
  for (let top = y + 4; top < base - 2; top += 4) {
    for (let col = x + 2; col < x + w - 2; col += 4) {
      p.box(col, top, 2, 1, p.night && (col + top) % 3 !== 0 ? p.glass : p.shade);
    }
  }
}

const letterforms: Record<string, readonly string[]> = {
  H: ["101","101","111","101","101"],
  O: ["111","101","101","101","111"],
  L: ["100","100","100","100","111"],
  Y: ["101","101","010","010","010"],
  W: ["101","101","101","111","101"],
  D: ["110","101","101","101","110"],
};

function inscription(box: PixelBox, text: string, x: number, y: number, colour: string) {
  [...text].forEach((letter, n) => letterforms[letter].forEach((row, dy) => [...row].forEach((dot, dx) => {
    if (dot === "1") box(x + n * 4 + dx, y + dy, 1, 1, colour);
  })));
}

function palm(p: Paint, x: number, y: number, h: number) {
  const top = y - h;
  line(p.box, x, y, x + 4, top, p.ink);
  line(p.box, x + 1, y, x + 5, top, p.shade);
  for (const [dx, dy] of [[-13,5],[-10,1],[-5,-4],[2,-5],[10,-2],[14,3],[9,6]]) {
    line(p.box,x+4,top,x+4+dx,top+dy,p.night?"#5b8276":"#7e9f76");
  }
}

const refinements: Partial<Record<CityArtwork, (p: Paint) => void>> = {
  "Los Angeles"(p) {
    const {box,night,stone,ink} = p;
    // The sign sits on a neighbouring ridge, distinct from the observatory.
    box(169,33,45,2,night?"#718689":"#a5b18e");box(173,31,37,2,night?"#718689":"#a5b18e");
    inscription(box,"HOLLYWOOD",175,34,night?"#e8d1a2":"#fff0ce");
    for (const [x,y,w] of [[21,57,38],[211,60,37]]) {
      box(x,y,w,12,night?"#947e77":"#d4ad8b");
      for(let d=0;d<5;d++) box(x-2+d*2,y-d,w+4-d*4,1,night?"#876b69":"#b77f65");
      dome(box,x+10,y+3,7,3,stone);box(x+7,y+6,7,6,stone);
      window(p,x+w-14,y+3,7,7);box(x+5,y+11,12,1,ink);
    }
    palm(p,58,74,28);palm(p,250,74,36);
  },
  Singapore(p) {
    const {box,night,stone,glass,ink}=p;
    const steel=night?"#7e9aa4":"#a2b9ba";
    for (const [x,w] of [[102,15],[122,15],[142,15]]) {
      box(x,26,w,32,steel);box(x+1,28,2,29,stone);
      for(let y=31;y<57;y+=3) {
        box(x+4,y,2,1,glass);box(x+8,y,2,1,glass);box(x+12,y,2,1,night?ink:glass);
      }
    }
    box(96,23,69,2,stone);box(100,25,66,2,stone);box(103,21,53,2,night?"#85a094":"#8ca782");
    box(160,22,10,1,stone);box(165,23,3,1,stone);box(96,24,4,1,stone);
    for(const [x,y,r] of [[177,67,9],[193,72,7]]) {
      line(box,x,y,x-r,y-16,ink);line(box,x,y,x+r,y-16,ink);box(x-1,y-12,3,12,ink);
      box(x-r,y-17,2*r+1,1,night?"#d39da1":"#a48093");
      box(x-r+2,y-18,2*r-3,1,night?"#d39da1":"#8caa86");
    }
  },
  Seoul(p) {
    const { box,night,ink,stone,glass,season }=p;
    skyline(p,111,41,12,55,night?"#617a8b":"#98a9af");
    skyline(p,155,33,14,55,night?"#6a8591":"#a1b3b0");
    box(137,15,4,35,stone);box(132,49,14,2,ink);box(138,6,2,13,ink);
    box(134,20,10,3,stone);box(132,23,14,3,ink);box(132,24,14,1,glass);
    box(134,26,10,2,stone);box(136,29,6,2,glass);
    for(const [x,y,w] of [[24,54,24],[69,51,24],[188,55,22]]) {
      line(box,x,y,x+4,y-3,ink);line(box,x+w,y,x+w-4,y-3,ink);
      box(x+4,y-3,w-7,1,season==="winter"?"#d6dfdb":ink);
      box(x+5,y+1,w-9,1,"#a88570");
      for(let dx=6;dx<w-4;dx+=3) box(x+dx,y+4,1,6,"#9d7866");
    }
  },
  Lima(p) {
    const {box,night,stone,ink,glass}=p;
    // The coast drops away in two bluff terraces beneath the upper walkway.
    for(let x=0;x<108;x++) {
      const y=76-Math.round(6*x/108);
      box(x,y+2,1,8,night?"#877970":"#b78e73");
      box(x,y+3+(x%19<7?1:0),1,2,night?"#a88e79":"#d0ab88");
      box(x,y+7,1,1,night?"#a28d7d":"#ccaa8c");
      if(x%13<6) box(x,y+10,1,1,night?"#8ca5a6":"#c7ddd4");
      if(x%17<8) box(x,y+1,1,1,night?"#7c9786":"#8ca380");
    }
    for(const [x,y,w] of [[15,48,25],[57,46,26],[181,53,27]]) {
      box(x,y,w,10,night?"#74656a":"#956e59");box(x-1,y-1,w+2,1,stone);
      for(let dx=2;dx<w-2;dx+=4) {box(x+dx,y+2,2,5,glass);box(x+dx-1,y+1,1,6,ink);}
      box(x-2,y+9,w+4,2,stone);box(x+1,y+11,w-2,1,ink);
    }
  },
  Dakar(p) {
    const {box,stone,night,ink,glass}=p;
    // Ouakam's Mosque of the Divinity, framed by the Atlantic shoreline.
    const wall=night?"#a4a295":"#e6d5aa";
    for(const x of [126,174]) {
      box(x,23,7,28,wall);box(x-1,24,9,2,stone);box(x+2,19,3,4,wall);box(x+3,16,1,3,ink);
      box(x+2,26,3,9,night?"#c5ad84":"#8d9f99");
    }
    box(132,42,45,20,wall);box(136,38,36,5,wall);dome(box,154,32,20,8,night?"#91a7a4":"#b9c3aa");
    box(152,29,1,3,stone);
    for(const x of [140,150,160,169]) window(p,x,48,4,8);
    box(130,61,49,1,glass);
    for(let x=149;x<257;x+=13) box(x,86+(x%3),7,1,night?"#a4b9b4":"#d9e3ce");
  },
  Nairobi(p) {
    const {box,night,ink,glass,stone,season}=p;
    skyline(p,97,32,19,57,night?"#6b8795":"#a5b7b0");
    skyline(p,152,35,13,56,night?"#6a7e8d":"#91a6a4");
    skyline(p,169,27,17,55,night?"#607990":"#99aeb0");
    // KICC's cylindrical shaft and broad circular roof.
    for(let y=22;y<55;y++) {
      box(122,y,17,1,night?"#8a8b81":"#c6af8a");
      box(124,y,2,1,stone);box(136,y,3,1,ink);
      if(y%3===0) box(127,y,10,1,glass);
    }
    box(117,19,27,3,stone);box(120,17,21,2,ink);box(125,15,12,2,stone);
    box(114,61,57,3,night?"#829297":"#96aca6");
    for(const x of [116,130,147,161]) {
      box(x,65,10,5,ink);box(x+1,66,8,3,glass);
      box(x+3,71,1,3,stone);
    }
    box(112,74,62,1,stone);
    if(season==="lush") for(const [x,y] of [[34,49],[196,53]]) {
      box(x-9,y,18,3,night?"#8d7f9f":"#ae97b8");box(x-5,y-3,10,3,night?"#9f87a4":"#bcabc7");
    }
  },
  Rome(p) {
    const {box,night,stone,ink}=p;
    for(const [x,y,w] of [[96,43,48],[99,50,53],[107,57,52]]) {
      box(x,y,w,1,stone);
      for(let d=1;d<w-4;d+=7) {
        box(x+d+1,y+2,3,1,ink);box(x+d,y+3,5,3,night?"#8a8d7f":ink);
      }
    }
    for(const [x,y] of [[49,48],[218,52]]) {window(p,x,y,7,8);box(x-2,y,1,7,"#779282");box(x+8,y,1,7,"#779282");}
  },
  Istanbul(p) {
    const {box,night,stone,ink}=p;
    dome(box,132,27,19,12,night?"#97a4a6":"#bba5a0");
    box(123,36,18,1,stone);box(131,24,1,4,stone);
    for(const x of [106,151]) { box(x,23,2,24,stone);box(x-2,33,6,1,ink);box(x,20,1,3,stone); }
    for(const [x,y] of [[30,81],[74,85],[165,84],[230,87]]) box(x,y,11,1,night?"#a9b5a5":"#c4d7cc");
  },
  Tokyo(p) {
    const {box,night,ink,glass}=p;
    for(const [x,y,w] of [[21,49,13],[104,52,16],[191,47,19]]) {
      box(x,y,w,3,night?"#ab7e85":"#b38d83");
      for(let d=2;d<w-2;d+=4) box(x+d,y+1,2,1,glass);
      box(x+2,y+4,1,7,ink);box(x+w-3,y+4,1,7,ink);
    }
    for(const x of [49,173,228]) box(x,61,2,3,night?"#e0ad7b":"#be786a");
  },
  Bali(p) {
    const {box,ink,night,stone}=p;
    for(let y=48;y<=64;y+=4) {
      const w=4+Math.floor((64-y)/4);
      box(109-w,y,w,3,night?"#859285":"#a2a488");box(116,y,w,3,night?"#859285":"#a2a488");
      box(109-w,y,3,1,stone);box(116+w-3,y,3,1,stone);
    }
    for(let n=0;n<3;n++) line(box,3,75+n*4,70,65+n*4,night?"#809a87":"#b0c185");
    palm(p,246,73,25);
  },
  "Mexico City"(p) {
    const {box,night,stone,ink,glass,season}=p;
    dome(box,125,23,23,12,night?"#bd956c":"#d4a36d");box(124,19,3,5,stone);
    box(119,28,1,6,stone);box(132,27,1,7,stone);
    box(99,40,52,2,stone);
    for(const x of [105,115,125,135,145]) {box(x,43,2,11,stone);box(x+3,46,3,7,ink);box(x+4,47,1,4,glass);}
    if (season==="spring") for(const [x,y] of [[43,58],[175,60],[204,58]]) {
      box(x-5,y,13,3,night?"#947d9f":"#ad8eb7");box(x-2,y-2,8,2,night?"#b094ad":"#c4a6c5");
    }
  },
  "Buenos Aires"(p) {
    const {box,night,stone,ink}=p;
    box(130,20,5,49,stone);box(131,16,3,4,stone);box(132,14,1,2,stone);
    box(129,68,7,2,ink);
    for(const [x,y] of [[21,45],[48,49],[207,44],[231,48]]) {
      window(p,x+2,y,7,6);balcony(p,x,y+5,12);box(x,y-2,12,1,stone);
    }
    box(195,68,20,2,night?"#94756c":"#b08a71");
  },
  Marrakech(p) {
    const {box,night,ink,stone}=p;
    box(120,23,13,35,night?"#aa8b7b":"#c79776");box(119,22,15,2,stone);
    box(123,17,7,5,night?"#ae907e":"#c79776");box(126,13,1,4,ink);box(125,15,3,1,ink);
    for(const y of [28,39,48]) {box(122,y,9,1,stone);box(124,y+2,5,3,ink);}
    for(const [x,y] of [[27,54],[62,56],[198,52]]) {
      dome(box,x+5,y,8,4,stone);box(x+1,y+4,9,9,ink);box(x+2,y+5,7,8,"#a27c6d");
    }
  },
  Vancouver(p) {
    const {box,night,stone,ink}=p;
    for(const x of [111,123,136,149]) {
      line(box,x-4,56,x+5,42,stone);line(box,x+5,42,x+8,56,stone);box(x-4,56,13,1,stone);
    }
    box(105,57,55,2,ink);
    for(const [x,y] of [[169,82],[198,84],[228,84]]) box(x,y,12,1,night?"#9faeab":"#d5e0d1");
  },
  Honolulu(p) {
    const {box,night,stone}=p;
    const crater=night?"#59747c":"#8fa892";
    for(let x=157;x<256;x++) {
      const y=x<199?47-Math.floor((x-157)/4):37+Math.floor((x-199)/5);
      box(x,y,1,54-y,crater);
    }
    line(box,181,41,202,36,stone);line(box,202,36,225,42,stone);
    palm(p,86,75,27);palm(p,235,77,27);
  },
  Santiago(p) {
    const {box,night,season,stone}=p;
    const ridge=night?"#91a6a9":season==="winter"?"#dce4df":"#b8c5b7";
    line(box,48,35,74,18,ridge);line(box,74,18,100,35,ridge);
    line(box,107,34,127,23,ridge);line(box,127,23,147,37,ridge);
    box(171,13,11,2,stone);skyline(p,186,29,14,55,night?"#69808d":"#a3b6b5");
  },
  Mumbai(p) {
    const {box,night,ink,stone}=p;
    for(const x of [119,164]) {
      box(x,45,5,13,stone);dome(box,x+2,42,6,3,stone);
    }
    dome(box,144,42,14,5,stone);dome(box,144,45,10,5,ink);box(139,49,11,11,ink);
    box(117,60,55,1,stone);
    for(const [x,y] of [[85,69],[211,72]]) {box(x,y,17,1,stone);box(x+1,y+1,1,5,ink);box(x+15,y+1,1,5,ink);}
  },
  Auckland(p) {
    const {box,night,stone,ink,glass}=p;
    box(166,12,3,46,stone);box(167,5,1,9,ink);box(161,23,13,3,ink);
    box(160,26,16,2,glass);box(162,28,12,2,stone);box(164,30,8,2,ink);
    for(const [x,y] of [[118,82],[143,85],[210,84]]) {
      line(box,x,y-9,x,y,stone);line(box,x,y-9,x+5,y-2,stone);box(x-2,y,10,1,ink);
    }
  },
};

export function paintTargetedFinishes(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason) {
  const paint = refinements[city];
  if (!paint) return;
  const night = light === "night";
  const variant = [...city].reduce((sum, char) => sum + char.charCodeAt(0),0) % 5;
  if (night) {
    box(36+variant*7,8,1,1,"#e8cf9b");
    box(205-variant*6,5+variant,1,1,"#d7c6a9");
  } else {
    box(32+variant*5,10,11+variant*2,1,"#d9e7dd");
    box(36+variant*5,9,6+variant,1,"#d9e7dd");
  }
  paint({box,night,season,ink:night?"#3b555e":"#536a64",stone:night?"#c1b49c":"#e4d6b7",
    glass:night?"#e9c387":"#8faaa5",shade:night?"#778b93":"#78928b"});
}
