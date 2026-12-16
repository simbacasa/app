import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Palette = ReturnType<typeof palette>;
function palette(night: boolean) {
  return {
    night, ink: night ? "#354f5b" : "#4c635b", trim: night ? "#bcad91" : "#ead9b5",
    glass: night ? "#e9c285" : "#8caea8", leaf: night ? "#5c7e70" : "#76966f",
    clay: night ? "#936f68" : "#bc8873", timber: night ? "#685f60" : "#856c58",
  };
}

function stroke(box: PixelBox, x: number, y: number, toX: number, toY: number, colour: string) {
  const count = Math.max(Math.abs(toX - x), Math.abs(toY - y));
  for (let i = 0; i <= count; i++) {
    const t = count ? i / count : 0;
    box(Math.round(x + (toX - x) * t), Math.round(y + (toY - y) * t), 1, 1, colour);
  }
}

function window(box: PixelBox, x: number, y: number, w: number, h: number, p: Palette) {
  box(x, y, w, h, p.ink);
  box(x + 1, y + 1, w - 2, h - 2, p.glass);
  if (w >= 6) box(x + Math.floor(w / 2), y + 1, 1, h - 2, p.ink);
}

function awning(box: PixelBox, x: number, y: number, w: number, tint: string, p: Palette) {
  box(x + 2, y - 1, w - 4, 1, tint);
  box(x, y, w, 3, tint);
  for (let i = 2; i < w - 1; i += 5) box(x + i, y, 2, 3, p.trim);
  box(x + 1, y + 3, 1, 6, p.ink);
  box(x + w - 2, y + 3, 1, 6, p.ink);
}

function railing(box: PixelBox, x: number, y: number, w: number, p: Palette) {
  box(x, y, w, 1, p.ink);
  for (let i = 0; i < w; i += 3) box(x + i, y + 1, 1, 3, p.ink);
  box(x, y + 4, w, 1, p.trim);
}

function gable(box: PixelBox, x: number, y: number, w: number, rise: number, tone: string) {
  for (let i = 0; i < rise; i++) {
    const inset = Math.round(i * (w - 3) / (2 * rise));
    box(x + inset, y - i, w - 2 * inset, 1, tone);
  }
}

function plant(box: PixelBox, x: number, y: number, p: Palette, season: PostcardSeason, bloom: string) {
  box(x + 1, y - 5, 1, 5, p.leaf);
  box(x - 1, y - 3, 5, 2, p.leaf);
  if (season === "spring" || season === "lush") box(x, y - 5, 2, 2, bloom);
  box(x - 1, y, 5, 2, p.clay);
}

function lightPost(box: PixelBox, x: number, y: number, p: Palette) {
  box(x, y - 10, 1, 10, p.ink);
  box(x, y - 10, 4, 1, p.ink);
  box(x + 2, y - 9, 3, 2, p.glass);
  if (p.night) box(x - 1, y, 6, 1, "#b0a080");
}

function arch(box: PixelBox, x: number, y: number, w: number, h: number, colour: string) {
  box(x + 2, y, w - 4, 1, colour);
  box(x + 1, y + 1, w - 2, 1, colour);
  box(x, y + 2, w, h - 2, colour);
}

export const collectionFinishes: Partial<Record<CityArtwork, (box: PixelBox, p: Palette, season: PostcardSeason) => void>> = {
  Hamburg(box, p) {
    // Brick warehouse hoists and deep loading doors beside the canal.
    for (const [x, y] of [[22,46],[70,48],[216,43]]) {
      arch(box,x,y,10,16,p.trim); arch(box,x+1,y+2,8,14,p.ink);
      box(x+3,y+3,4,10,p.glass); box(x+4,y-8,2,6,p.ink);box(x+4,y-9,8,1,p.ink);
      box(x-3,y+17,17,1,p.trim);
    }
    railing(box,148,69,32,p);
  },
  Munich(box, p, season) {
    // Painted shutters, a striped market shade and boxes of geraniums.
    for (const [x,y] of [[23,47],[51,55],[220,46]]) {
      window(box,x,y,7,8,p);box(x-3,y+1,2,6,p.leaf);box(x+8,y+1,2,6,p.leaf);box(x-1,y+8,9,1,p.trim);
      if (season !== "winter") plant(box,x+2,y+7,p,season,"#df9f9b");
    }
    awning(box,166,63,22,"#759c9f",p); lightPost(box,151,72,p);
  },
  Paris(box, p) {
    // Long wrought-iron balconies, zinc dormers and a pair of terrace chairs.
    for (const [x,y,w] of [[17,47,38],[69,43,32],[215,47,37]]) {
      railing(box,x,y,w,p); gable(box,x+5,y-12,9,4,p.ink);window(box,x+7,y-14,4,6,p);
    }
    for (const x of [190,218]) {box(x,72,8,1,p.trim);box(x+3,73,1,4,p.ink);box(x-3,73,2,4,p.timber);box(x+9,73,2,4,p.timber);}
  },
  London(box, p) {
    // Bay-window terraces, coal-dark railings and a red pillar box.
    for (const [x,y] of [[18,56],[43,54],[70,57]]) {
      box(x,y,13,9,p.trim);window(box,x+1,y+1,11,7,p);box(x+4,y+1,1,6,p.ink);box(x+8,y+1,1,6,p.ink);
      railing(box,x-3,y+10,19,p);
    }
    box(104,67,6,9,"#a76d65");box(103,67,8,2,"#b77c71");box(105,70,4,1,p.ink);
  },
  Amsterdam(box, p, season) {
    // Hoist beams, contrasting gable necks and a potted doorstep garden.
    for (const [x,y] of [[67,18],[89,29],[215,24],[243,34]]) {
      box(x,y,10,2,p.trim);box(x+4,y-4,2,8,p.timber);box(x+6,y-4,4,1,p.ink);
    }
    for (const x of [16,44,189,237]) plant(box,x,68,p,season,"#d5969f");
    railing(box,192,64,28,p);
  },
  Copenhagen(box, p) {
    // A harbour ladder, folded café shade and Nyhavn's painted doorways.
    for (const [x,y] of [[30,48],[77,50],[143,55]]) {
      arch(box,x,y,8,12,p.trim);arch(box,x+1,y+2,6,10,p.ink);box(x+2,y+3,4,4,p.glass);
    }
    box(154,65,1,13,p.timber);box(160,65,1,13,p.timber);
    for(let y=68;y<78;y+=3) box(154,y,7,1,p.trim);
    awning(box,105,58,22,"#ab7c73",p);
  },
  Barcelona(box, p, season) {
    // Curved iron balcony fronts, mosaic borders and shutters.
    for (const [x,y] of [[35,48],[65,43],[204,47],[232,50]]) {
      window(box,x,y,8,7,p);box(x-3,y,2,6,p.leaf);box(x+9,y,2,6,p.leaf);railing(box,x-2,y+5,13,p);
    }
    for(let x=16;x<64;x+=2) box(x,71+(x%5===0?1:0),2,1,x%4===0?p.trim:"#71999b");
    plant(box,220,70,p,season,"#dfa0aa");
  },
  Rome(box, p) {
    // Tall shutters and a travertine fountain in the foreground piazza.
    for (const [x,y] of [[21,50],[48,55],[186,53],[228,48]]) {
      arch(box,x,y,9,10,p.trim);window(box,x+2,y+2,5,7,p);box(x-2,y+2,2,6,p.leaf);box(x+9,y+2,2,6,p.leaf);
    }
    box(110,69,21,2,p.trim);box(113,71,15,2,p.trim);box(117,67,8,2,p.glass);box(120,63,2,5,p.trim);
    box(117,65,8,1,p.trim);
  },
  Istanbul(box, p) {
    // Timber waterfront shutters and a low tea table near the ferry landing.
    for(const [x,y] of [[43,51],[64,48],[219,53]]) {
      box(x,y,20,2,p.timber);window(box,x+2,y+2,7,8,p);window(box,x+11,y+2,7,8,p);
      box(x,y+11,20,1,p.trim);
    }
    box(188,73,17,1,p.trim);box(192,74,1,4,p.ink);box(201,74,1,4,p.ink);
    for(const x of [192,199]) {box(x,70,2,3,"#a86d58");box(x-1,72,4,1,p.trim);}
  },
  Tokyo(box, p) {
    // Staggered shop awnings, noren and red lanterns under the power lines.
    awning(box,18,59,25,"#a68284",p); awning(box,188,61,23,"#6e9397",p);
    for(const x of [49,99,216]) {
      box(x+1,57,1,4,p.ink); arch(box,x-1,61,6,6,p.clay);box(x,63,2,2,p.glass);
    }
    for(let x=188;x<211;x+=5) box(x,65,4,3,"#739287");
  },
  "Los Angeles"(box, p) {
    // Low courtyard bungalow porches under the palms and a stepped tile roof.
    for (const [x,y] of [[31,57],[199,55],[238,61]]) {
      gable(box,x,y,24,7,p.clay);box(x+2,y+1,20,3,p.trim);
      window(box,x+5,y+4,7,6,p);box(x+16,y+3,4,9,p.timber);
      box(x+2,y+10,1,5,p.ink);box(x+20,y+10,1,5,p.ink);
    }
  },
  Bangkok(box, p) {
    // Roof tiers and a floating market stall along the canal frontage.
    for (const [x,y,w] of [[14,49,32],[50,44,26],[77,48,30]]) {
      for(let d=0;d<3;d++) gable(box,x+d*3,y-d*3,w-d*6,5,p.clay);
      box(x+4,y+1,w-8,2,p.trim);
    }
    awning(box,180,69,21,"#a77d68",p);box(179,79,25,2,p.ink);box(182,81,18,1,p.trim);
  },
  Bali(box, p, season) {
    // Stepped pavilions and low offerings beside the terraced rice edge.
    for(let i=0;i<4;i++) gable(box,207+i*3,56-i*4,32-i*6,4,p.timber);
    box(212,57,2,13,p.ink);box(232,57,2,13,p.ink);
    for(const x of [117,167,196]) {box(x,75,7,1,p.trim);box(x+1,73,4,2,season==="lush"?"#d1af76":"#baa36d");}
  },
  "Mexico City"(box, p, season) {
    // Volcanic-stone plinths, arched casements and jacaranda street trees.
    for(const [x,y] of [[17,55],[42,52],[210,54],[234,57]]) {
      box(x-2,y+11,19,3,p.clay);arch(box,x,y,9,10,p.trim);arch(box,x+1,y+2,7,8,p.ink);box(x+2,y+4,5,4,p.glass);
    }
    if(season==="spring") for(const [x,y] of [[46,62],[181,63],[203,65]]) {
      box(x-6,y,13,3,"#ad93b6");box(x-3,y-2,9,3,"#bda2c1");
    }
  },
  Rio(box,p) {
    // Wave-pattern pavement and the striped edge of a beach kiosk.
    for(let x=157;x<270;x++) box(x,85+Math.round(2*Math.sin(x/6)),1,1,p.trim);
    awning(box,152,69,23,"#799b9c",p);
    for(const [x,y] of [[180,76],[207,74],[242,76]]) {
      box(x,y-6,1,7,p.timber);box(x-4,y-6,9,1,p.trim);box(x-2,y-7,5,1,p.clay);
    }
  },
  "Buenos Aires"(box,p) {
    // Porteño corner shop, decorative ironwork and a shaded pavement café.
    awning(box,124,62,28,"#a37d72",p); railing(box,43,52,21,p); railing(box,204,53,22,p);
    for(const x of [132,146]) {box(x,73,7,1,p.trim);box(x+3,74,1,4,p.ink);}
  },
  Naples(box,p) {
    // Tall shutters and laundry between adjoining hillside houses.
    for(const [x,y] of [[11,38],[42,47],[86,54]]) {
      window(box,x,y,8,9,p);box(x-3,y+1,2,7,p.leaf);box(x+9,y+1,2,7,p.leaf);railing(box,x-2,y+7,13,p);
    }
    stroke(box,70,42,106,52,p.timber);box(79,45,5,4,p.trim);box(92,48,5,4,p.clay);
  },
  "Reykjavík"(box,p,season) {
    // Corrugated metal and painted gables hug the quiet street.
    for(const [x,y,w] of [[15,56,27],[47,53,24],[191,55,26],[233,56,23]]) {
      gable(box,x,y,w,7,p.ink);
      for(let dx=2;dx<w-1;dx+=3) box(x+dx,y+2,1,7,p.timber);
      if(season==="winter") stroke(box,x,y-1,x+Math.floor(w/2),y-7,p.trim);
      window(box,x+8,y+3,7,5,p);
    }
  },
  Marrakech(box,p) {
    // Recessed arches, woven shades and planters in a shaded medina lane.
    for(const [x,y] of [[30,48],[189,49],[220,54]]) {
      arch(box,x,y,13,16,p.trim);arch(box,x+2,y+2,9,14,p.ink);box(x+4,y+4,5,7,p.timber);
    }
    awning(box,20,63,26,"#b17f71",p);
    for(const [x,y] of [[45,76],[179,72],[235,75]]) plant(box,x,y,p,"dry",p.clay);
  },
  Seoul(box,p,season) {
    // Tiled hanok eaves, timber lattice and a stone threshold.
    for(const [x,y,w] of [[21,51,29],[71,49,26],[184,52,36]]) {
      gable(box,x-3,y,w+6,5,p.ink); box(x,y+1,w,1,p.trim);
      for(let dx=4;dx<w-3;dx+=4) {box(x+dx,y+3,2,8,p.timber);box(x+dx+2,y+4,2,5,p.glass);}
      if(season==="winter") box(x+1,y-2,w-2,1,p.trim);
    }
    box(204,73,17,1,p.trim);box(202,74,21,1,p.ink);
  },
  Singapore(box,p) {
    // Pastel shophouses and a five-foot way under deep arches.
    for(const [x,y] of [[40,47],[61,53],[184,52],[209,54]]) {
      box(x-1,y,17,1,p.trim);window(box,x+1,y+2,6,6,p);window(box,x+9,y+2,5,6,p);
      arch(box,x+2,y+10,11,10,p.ink); arch(box,x+4,y+12,7,8,p.glass);
    }
    awning(box,52,66,21,"#a37775",p);
  },
  Sydney(box,p,season) {
    // Verandahs and iron lace set back from the harbour edge.
    for(const [x,y] of [[19,52],[51,55],[220,48]]) {
      gable(box,x,y,25,5,p.clay);window(box,x+6,y+3,12,8,p);
      railing(box,x+3,y+11,20,p);box(x+3,y+11,1,6,p.timber);box(x+22,y+11,1,6,p.timber);
    }
    if(season==="spring" || season==="summer") for(const [x,y] of [[19,70],[238,70]]) plant(box,x,y,p,season,"#aca1c4");
    // A continuous wharf promenade keeps the foreground route ashore.
    box(0,77,270,5,p.trim); box(0,81,270,1,p.timber);
    for(let x=6;x<270;x+=12) box(x,79,1,2,p.timber);
    for(let x=16;x<270;x+=27) box(x,82,2,4,p.ink);
  },
  Vancouver(box,p) {
    // Timber porch posts and a stepped harbour float beneath the mountains.
    for(const [x,y] of [[20,57],[60,53],[233,57]]) {
      gable(box,x,y,24,7,p.ink);window(box,x+4,y+4,8,7,p);
      box(x+1,y+11,22,1,p.trim);box(x+3,y+11,1,6,p.timber);box(x+20,y+11,1,6,p.timber);
    }
    for(const [x,y,w] of [[149,81,31],[186,83,24]]) {box(x,y,w,1,p.trim);box(x+3,y+1,1,4,p.ink);}
  },
  Honolulu(box,p) {
    // Breezy louvres and a shaded lanai just behind the beach.
    for(const [x,y,w] of [[18,57,23],[66,51,26],[229,57,27]]) {
      gable(box,x-2,y,w+4,4,p.clay);
      for(let dy=3;dy<10;dy+=2) box(x+4,y+dy,w-8,1,p.glass);
      box(x,y+11,w,1,p.trim);box(x+2,y+11,1,6,p.timber);box(x+w-3,y+11,1,6,p.timber);
    }
    stroke(box,157,75,170,73,p.trim);stroke(box,164,76,174,75,"#bd8b71");
  },
  Lima(box,p) {
    // Enclosed wooden balconies and a breezy Miraflores railing.
    for(const [x,y,w] of [[17,47,24],[59,44,21],[181,55,25]]) {
      box(x,y,w,8,p.timber);box(x-1,y-1,w+2,1,p.trim);
      for(let dx=2;dx<w-1;dx+=4) box(x+dx,y+2,2,4,p.glass);
      box(x-1,y+8,w+2,1,p.ink);box(x+1,y+9,w-2,1,p.trim);
    }
    railing(box,110,70,25,p);
  },
  Santiago(box,p,season) {
    // Tile roofs and a recessed courtyard below the Andean ridgeline.
    for(const [x,y,w] of [[22,52,27],[63,53,21],[206,55,27]]) {
      gable(box,x,y,w,5,p.clay);box(x+2,y+1,w-4,9,p.trim);
      arch(box,x+8,y+3,10,7,p.ink);box(x+10,y+5,6,5,p.glass);
    }
    for(const x of [126,149]) plant(box,x,72,p,season,"#cc9eae");
  },
  Dakar(box,p) {
    // Painted pirogue ribs and deep verandah shade by the market.
    awning(box,19,58,27,"#ba8b66",p);awning(box,92,61,23,"#8d9f82",p);
    for(const [x,y] of [[157,83],[198,85],[242,83]]) {
      box(x,y,16,2,p.ink);box(x+2,y,13,1,p.clay);box(x+6,y,4,1,p.trim);
      stroke(box,x+9,y-2,x+15,y+1,p.trim);
    }
  },
  Nairobi(box,p,season) {
    // Shaded market counters, timber lintels and drought-tolerant planting.
    for(const [x,y,w] of [[14,60,24],[53,57,24],[221,62,27]]) {
      awning(box,x,y,w,x<50?"#9e7d6e":"#879678",p);
      box(x+2,y+7,w-4,2,p.timber);
      for(let dx=3;dx<w-3;dx+=6) box(x+dx,y+5,3,2,season==="lush"?"#a8a06a":"#b79b72");
    }
  },
  Mumbai(box,p) {
    // Arcaded stone frontages and cloth shades above the pavement.
    for(const [x,y,w] of [[16,58,30],[52,55,26],[214,52,32]]) {
      box(x,y,w,11,p.trim);box(x-1,y-1,w+2,1,p.timber);
      for(let dx=3;dx<w-6;dx+=8) arch(box,x+dx,y+2,6,9,p.ink);
    }
    awning(box,94,67,24,"#a97978",p);
  },
  Auckland(box,p) {
    // Weatherboard villas with fretwork verandahs and a harbour mooring.
    for(const [x,y,w] of [[19,53,29],[58,56,24],[223,52,27]]) {
      gable(box,x,y,w,6,p.ink);box(x+2,y+1,w-4,10,p.trim);
      for(let dy=3;dy<10;dy+=2) box(x+3,y+dy,w-6,1,p.timber);
      window(box,x+7,y+3,8,6,p);box(x+1,y+11,w-2,1,p.ink);box(x+w-4,y+11,1,5,p.ink);
    }
    box(179,80,1,7,p.ink);stroke(box,179,81,187,86,p.trim);
  },
};

export function paintCollectionDetails(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason) {
  collectionFinishes[city]?.(box, palette(light === "night"), season);
}
