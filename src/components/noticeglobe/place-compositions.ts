import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Point = readonly [number, number];
type Roof = "stepped" | "bell" | "gable" | "mansard" | "terrace";
const bespoke = new Set<CityArtwork>(["Amsterdam", "Barcelona", "Copenhagen", "Hamburg", "Lisbon", "London", "Paris"]);
export const hasDedicatedComposition = (city: CityArtwork) => bespoke.has(city);

function profile(points: readonly Point[], x: number) {
  const end = points.findIndex(([next]) => next > x);
  if (end < 0) return points[points.length - 1][1];
  if (end === 0) return points[0][1];
  const [a, top] = points[end - 1], [b, bottom] = points[end];
  return Math.round(top + (bottom - top) * (x - a) / (b - a));
}

const lisbonPavement: readonly Point[] = [[0,77],[47,73],[95,63],[140,56],[186,53],[228,40],[269,32]];

function amsterdamBridgeCurve(x: number) {
  return Math.round(12 * (1 - ((x - 136) / 42) ** 2));
}

export function dedicatedWalkingSurface(city: CityArtwork, nativeX: number) {
  if (city === "Amsterdam") {
    if (nativeX >= 95 && nativeX <= 178) {
      return 69 - amsterdamBridgeCurve(nativeX);
    }
    return 69;
  }
  if (city === "Lisbon") return profile(lisbonPavement, nativeX) + 1;
  if (city === "Sydney") return 77;
  return undefined;
}

function band(box: PixelBox, points: readonly Point[], depth: number, colour: string) {
  for (let x = points[0][0]; x <= points[points.length - 1][0]; x++) {
    box(x, profile(points, x), 1, depth, colour);
  }
}

function edge(box: PixelBox, points: readonly Point[], colour: string) {
  for (let index = 1; index < points.length; index++) {
    const [x,y] = points[index - 1], [endX,endY] = points[index];
    const length = Math.max(Math.abs(endX-x), Math.abs(endY-y));
    if (!length) continue;
    for (let step = 0; step <= length; step++) {
      box(Math.round(x+(endX-x)*step/length), Math.round(y+(endY-y)*step/length), 1, 1, colour);
    }
  }
}

function house(box: PixelBox, x: number, top: number, width: number, bottom: number, wall: string, roof: Roof, ink: string, light: string, cap: string) {
  box(x, top, width, bottom-top, ink);
  box(x+1, top+1, width-2, bottom-top-1, wall);
  const height = roof === "terrace" ? 2 : roof === "mansard" ? 5 : 8;
  for (let row = 0; row < height; row++) {
    const inset = roof === "stepped" ? Math.floor(row/2)*2
      : roof === "bell" ? Math.round((row/height)**.6*width*.39)
      : roof === "gable" ? Math.round(row/height*width*.5)
      : roof === "mansard" ? 1+row : 0;
    box(x+inset, top-row-1, width-2*inset, 1, cap);
  }
  box(x-1,top,width+2,1,cap);
  const stride = width < 18 ? 5 : 7;
  for (let row=top+5; row<bottom-5; row+=8) {
    for(let col=x+3;col<x+width-4;col+=stride) {
      box(col,row,3,5,ink); box(col+1,row+1,1,3,light);
      box(col-1,row+5,5,1,cap);
    }
  }
  box(x+Math.floor(width/2)-2,bottom-7,4,7,ink);
}

function palm(box: PixelBox, x: number, ground: number, height: number, green: string, ink: string) {
  const y=ground-height;
  edge(box,[[x,ground],[x+2,y+7],[x+5,y]],ink);
  for (const [dx,dy] of [[-12,3],[-7,-4],[1,-5],[9,-1],[13,5]]) {
    edge(box,[[x+5,y],[x+5+Math.round(dx*.6),y+dy-2],[x+5+dx,y+dy]],green);
    box(x+4+Math.round(dx*.6),y+dy-1,3,1,green);
  }
}

function awning(box: PixelBox, x: number, y: number, width: number, cloth: string, pale: string, ink: string) {
  box(x,y,width,4,cloth);
  for(let offset=2;offset<width-1;offset+=5) box(x+offset,y,2,4,pale);
  box(x-1,y+4,width+2,1,ink);
  box(x+2,y+5,1,9,ink); box(x+width-3,y+5,1,9,ink);
}

function bicycle(box: PixelBox, x: number, y: number, ink: string) {
  for(const wheel of [x,x+9]) {
    box(wheel+1,y,3,1,ink); box(wheel,y+1,1,3,ink);
    box(wheel+4,y+1,1,3,ink); box(wheel+1,y+4,3,1,ink);
  }
  edge(box,[[x+2,y+2],[x+5,y-2],[x+8,y+2],[x+2,y+2],[x+7,y-2],[x+11,y+2]],ink);
  box(x+4,y-3,3,1,ink); box(x+8,y-4,2,1,ink);
}

export function paintDedicatedComposition(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason) {
  const night = light === "night";
  const water = night ? "#526f86" : "#93bcc1";
  const glint = night ? "#8faaa2" : "#c5d9cd";
  const ink = night ? "#344d56" : "#496763";
  const stone = night ? "#a99c8b" : "#e4d3ad";
  const lightInWindows = night ? "#edc584" : "#9eb8b2";
  const plaster = (day: string, evening: string) => night ? evening : day;
  const snow = season==="winter" && city==="Copenhagen";
  const ground = snow ? (night ? "#a5b6b5" : "#dce5dc") : plaster("#cfbd9d","#8c8d80");
  const paving = (y: number) => {
    box(0,y,270,90-y,ground); box(0,y,270,1,stone);
    for(let x=3;x<270;x+=9) box(x,y+3,4,1,stone);
  };
  if (city === "Amsterdam") {
    box(0,55,270,35,water);
    for(const [x,y,w,form,colour] of [
      [0,37,18,"stepped","#976e61"],[19,29,21,"bell","#ac8270"],[42,34,17,"gable","#ceb492"],
      [60,21,24,"stepped","#987669"],[86,33,19,"bell","#baa17f"],[106,39,19,"gable","#9eafa2"],
      [171,40,18,"stepped","#b28d78"],[191,32,19,"bell","#c9b18b"],[211,27,22,"stepped","#946f60"],
      [235,35,16,"gable","#aab49b"],[253,43,17,"bell","#ac8770"],
    ] as const) house(box,x,y,w,62,plaster(colour,"#7b7973"),form,ink,lightInWindows,stone);
    box(0,62,270,4,stone);
    // The arch is a water opening in the brick, rather than a decoration on the pavement.
    for(let x=95;x<=178;x++) {
      const curve=amsterdamBridgeCurve(x);
      box(x,70-curve,1,12+curve,plaster("#a07869","#756f72"));
      if(curve>3) box(x,76-curve,1,7+curve,water);
      box(x,69-curve,1,2,stone);
    }
    band(box,[[0,70],[68,70],[95,69]],7,ground);
    band(box,[[178,69],[205,70],[269,70]],7,ground);
    box(0,69,95,1,stone); box(179,69,91,1,stone);
    for(let x=4;x<268;x+=13) box(x,83+x%4,8,1,glint);
    box(0,86,270,4,ground);
    bicycle(box,202,69,ink); bicycle(box,224,70,ink);
    const plants = season === "autumn" ? "#b18463" : "#789a74";
    for (const x of [17,78,185,253]) {
      box(x,59,2,9,ink); box(x-4,49,10,10,plants); box(x-2,47,7,3,plants);
    }
    if(season==="spring") for(let x=7;x<91;x+=8) {
      box(x,83,1,4,plants); box(x-1,81,3,2,x%3 ? "#d99691" : "#e3c587");
    }
  } else if (city === "Copenhagen") {
    box(0,58,270,32,water);
    const homes = [[0,33,22,"#c28b76"],[23,29,18,"#ddb581"],[42,39,20,"#9fafa1"],[65,35,25,"#b99185"],
      [94,27,16,"#dbc193"],[111,36,22,"#aa837a"],[134,44,21,"#a3b2a1"],[157,40,19,"#cc9d7c"],[178,47,21,"#d4b68e"]] as const;
    for(const [x,y,w,colour] of homes) house(box,x,y,w,62,plaster(colour,"#85817a"),"gable",ink,lightInWindows,snow ? "#dce5dc" : "#956c5f");
    band(box,[[0,62],[122,64],[201,64],[269,56]],5,ground);
    for (let x=10;x<187;x+=18) box(x,66,2,5,ink);
    for(const [x,y] of [[48,76],[105,80],[172,71]]) {
      box(x,y,31,3,ink); box(x+3,y-2,24,2,stone); box(x+12,y-19,1,17,ink);
      edge(box,[[x+12,y-18],[x+25,y-3]],glint);
    }
    band(box,[[0,73],[137,74],[174,77],[226,75],[269,71]],7,ground);
    edge(box,[[0,73],[137,74],[174,77],[226,75],[269,71]],stone);
    box(0,87,270,3,ground); bicycle(box,222,71,ink);
    for (const x of [30,143]) {
      box(x,62,2,12,ink);
      const leaf = season === "autumn" ? "#b18463" : "#899e79";
      if (!snow) { box(x-6,58,14,7,leaf); box(x-3,55,8,4,leaf); }
    }
    awning(box,71,55,18,"#bb8e78",stone,ink);
    for(let x=5;x<270;x+=17) box(x,84+x%2,9,1,glint);
  } else if (city === "Hamburg") {
    box(0,58,270,32,water);
    const brick=plaster("#a77767","#775f63");
    for(const [x,y,w] of [[1,34,37],[39,28,30],[70,37,28]]) {
      house(box,x,y,w,64,brick,"stepped",ink,lightInWindows,"#997163");
      for(let row=y+3;row<64;row+=4) box(x+1,row,w-2,1,"#b38b76");
    }
    box(132,43,104,22,brick); box(132,43,104,3,ink); box(134,49,102,2,stone);
    for(let x=137;x<231;x+=9) for(let y=53;y<64;y+=5) box(x,y,2,2,ink);
    const crest: Point[]=[[129,27],[140,12],[155,24],[172,30],[188,22],[206,26],[224,14],[238,26]];
    for(let x=129;x<=238;x++) {
      const y=profile(crest,x);
      box(x,y,1,43-y,plaster("#91b0b8","#627e91"));
      if(x%4===0) for(let pane=y+3;pane<42;pane+=5) box(x,pane,1,2,lightInWindows);
    }
    edge(box,crest,glint);
    for(const x of [110,252]) {
      edge(box,[[x,63],[x,31],[x-15,37]],ink); box(x-14,37,1,13,ink);
      box(x-1,47,4,3,stone);
    }
    box(0,75,153,6,ground); box(0,74,153,1,stone);
    for(let x=7;x<266;x+=19) box(x,83+x%3,12,1,glint);
  } else if (city === "Lisbon") {
    box(0,54,270,36,water);
    band(box,[[0,66],[55,65],[108,51],[170,48],[216,30],[269,22]],64,plaster("#a4aa82","#667d70"));
    const walls = [[7,45,22,66,"#d8be90"],[34,40,22,65,"#a5b5a2"],[65,37,20,60,"#c99e80"],
      [93,29,24,55,"#e1c4a0"],[149,31,18,53,"#a7bbb0"],[176,24,23,48,"#d3a280"],
      [205,18,24,37,"#d6bd91"],[232,13,19,31,"#acc0ad"],[251,8,19,27,"#c7a085"]] as const;
    for(const [x,y,w,b,wall] of walls) {
      house(box,x,y,w,b,plaster(wall,"#88867a"),"gable",ink,lightInWindows,"#ad7f69");
      if(x===34||x===149||x===232) for(let row=y+2;row<b-4;row+=3) for(let col=x+2;col<x+w-2;col+=3) {
        box(col,row,1,1,plaster("#6f939e","#789398"));
      }
    }
    const slope = lisbonPavement;
    band(box,slope,8,stone);
    for(let x=0;x<270;x+=3) box(x,profile(slope,x)+3,2,1,ink);
    for(let x=28;x<251;x+=5) box(x,profile(slope,x)+6,2,1,ink);
    awning(box,14,57,20,"#9e7a64",stone,ink);
    box(18,70,11,1,stone);
    for(let x=19;x<28;x+=4) box(x,68,3,2,"#d7ad64");
    for (const [x,y,w] of [[152,66,34],[176,74,42],[219,53,33],[229,64,41],[241,77,29]]) {
      band(box,[[x,y],[x+w-1,y-6]],3,plaster("#b8aa84","#82937b"));
      for(let dx=2;dx<w;dx+=8) box(x+dx,y-Math.round(6*dx/w)-2,3,2,plaster("#799a76","#648577"));
    }
    box(0,86,270,4,ground);
  } else if (city === "Barcelona") {
    box(0,62,270,28,plaster("#a5c1b6","#677f83"));
    const church=plaster("#c9aa83","#998b87");
    box(106,45,60,24,church); box(112,39,48,9,stone);
    for(const [x,tip,base] of [[112,24,13],[126,15,12],[141,12,13],[157,22,13]]) {
      for(let y=tip;y<58;y++) {
        const half=Math.max(1,Math.floor((y-tip)*base/(58-tip)/2));
        box(x-half,y,half*2+1,1,church);
        if(y>tip+7&&y%5<2) box(x,y,1,1,ink);
      }
      box(x-1,tip-3,3,3,"#b98374");
    }
    for(const x of [119,133,147]) {
      box(x,50,5,14,ink); box(x+2,48,1,3,ink); box(x+2,54,1,6,lightInWindows);
    }
    for(const [x,y,w,c] of [[1,35,33,"#cb9d7d"],[34,28,27,"#cfb793"],[62,39,29,"#bd9c84"],
      [188,32,33,"#ceab89"],[221,37,24,"#a9b29a"],[246,44,24,"#c49c80"]] as const) {
      house(box,x,y,w,70,plaster(c,"#817c75"),"terrace",ink,lightInWindows,stone);
      for(let row=y+10;row<64;row+=8) for(let col=x+4;col<x+w-5;col+=10) {
        box(col,row,8,1,ink); box(col,row-3,1,3,ink); box(col+7,row-3,1,3,ink);
      }
    }
    paving(75);
    for(const [x,h] of [[15,19],[91,28],[177,22],[258,16]]) palm(box,x,76,h,"#809a73",ink);
    awning(box,206,64,25,"#947e83",stone,ink);
    for(let x=111;x<194;x+=3) box(x,83+Math.round(2*Math.sin(x/6)),2,1,["#bd8e7d","#e7d5a5","#7d9e96"][x%7%3]);
  } else if (city === "Paris") {
    box(0,55,270,35,plaster("#a7b49b","#667c78"));
    const boulevard: Point[]=[[0,80],[51,76],[112,66],[159,64],[222,72],[269,77]];
    band(box,boulevard,30,ground);
    edge(box,[[49,80],[112,68],[159,66],[216,76]],stone);
    const x=136;
    const tower = night ? "#b9a17c" : "#4e625d";
    edge(box,[[x-28,66],[x-17,52],[x-8,34],[x-4,17],[x,6],[x+4,17],[x+8,34],[x+17,52],[x+28,66]],tower);
    edge(box,[[x-25,66],[x-14,51],[x-6,32],[x-2,15]],tower);
    edge(box,[[x+25,66],[x+14,51],[x+6,32],[x+2,15]],tower);
    box(x-17,50,34,2,tower);
    box(x-9,34,18,2,tower);
    for(let y=17;y<49;y+=5) {
      const w=Math.round(3+(y/49)**2*11);
      edge(box,[[x-w,y],[x+w,y+4]],tower);
      edge(box,[[x+w,y],[x-w,y+4]],tower);
    }
    edge(box,[[x-20,64],[x-13,55],[x-6,52],[x+6,52],[x+13,55],[x+20,64]],tower);
    box(x,4,1,7,tower);
    for(const [left,y,width] of [[0,27,40],[41,34,32],[74,42,24],[175,43,27],[203,34,33],[237,28,33]]) {
      house(box,left,y,width,profile(boulevard,left),plaster("#d2bca0","#8f8980"),"mansard",ink,lightInWindows,"#778c8a");
      box(left+8,y-8,3,4,ink); box(left+width-9,y-7,3,3,ink);
      for(let floor=y+12;floor<profile(boulevard,left)-3;floor+=8) {
        box(left+2,floor,width-4,1,ink); box(left+3,floor+1,width-6,1,stone);
      }
    }
    awning(box,194,61,23,"#ad8378",stone,ink);
    for(const x of [180,225,249]) {
      box(x,71,2,7,ink); box(x-3,71,8,1,stone);
    }
  } else if (city === "London") {
    box(0,65,270,25,water);
    const masonry=plaster("#c5ae8a","#9b9382");
    box(102,48,138,20,masonry);
    for(let x=103;x<237;x+=8) {box(x,45,3,5,masonry);box(x+1,53,2,11,ink);}
    box(146,25,20,42,masonry);
    for(const x of [148,153,159,164]) box(x,36,1,29,ink);
    box(144,26,24,2,stone); box(144,37,24,2,stone);
    band(box,[[144,25],[150,18],[154,10],[156,5],[158,10],[162,18],[168,25]],4,ink);
    box(152,28,9,8,ink); box(153,29,7,6,lightInWindows);
    box(156,30,1,3,ink); box(156,33,3,1,ink);
    for(const [x,y,w] of [[0,36,25],[26,33,26],[54,40,21],[239,41,31]]) {
      house(box,x,y,w,72,plaster("#ad8172","#796d6e"),"mansard",ink,lightInWindows,"#a38c77");
      box(x+3,y-7,3,4,ink);
    }
    paving(78);
    for(let x=94;x<236;x+=13) box(x,72+x%3,7,1,glint);
    box(56,63,8,15,"#ac6b65"); box(57,66,6,6,lightInWindows); box(55,62,10,2,"#a0635c");
  }
}

export function paintDedicatedMotion(box: PixelBox, city: CityArtwork, elapsed: number, light: PostcardLight, previous = false) {
  const phase = (elapsed % 11_000) / 11_000;
  const cream = light === "night" ? "#d8bd8f" : "#eee0bf";
  const ink = "#466964";
  if (city === "Amsterdam" || city === "Hamburg" || city === "Copenhagen") {
    const x = city === "Amsterdam" ? 15+Math.floor(61*phase) : city === "Hamburg" ? 117+Math.floor(105*phase) : 204+Math.floor(38*phase);
    const y = city === "Copenhagen" ? 77 : city === "Hamburg" ? 78 : 76;
    box(x,y,20,2,ink); box(x+3,y+2,14,1,ink); box(x+5,y-3,11,3,cream);
    box(x+8,y-2,3,1,"#89aca5"); if(x>4) box(x-4,y+3,6,1,cream);
  } else if (city === "Lisbon") {
    if (previous) {
      const x=58+Math.floor(151*phase);
      const y=profile(lisbonPavement,x)+1;
      box(x,y-13,19,11,"#cd9c50"); box(x+1,y-14,17,2,cream);
      box(x+2,y-11,13,5,"#7faaa5"); box(x+6,y-11,1,5,ink); box(x+11,y-11,1,5,ink);
      box(x+3,y-2,3,2,ink); box(x+13,y-2,3,2,ink); box(x+16,y-5,2,1,cream);
      return;
    }
    // Each wheel sits on the rail at its own position on the hill.
    const travel = elapsed % 18_000;
    if (travel > 12_500) return;
    const start = Math.round(-24 + 298 * travel / 12_500);
    for (let dx = 0; dx < 21; dx++) {
      const x = start + dx;
      if (x < 0 || x >= 270) continue;
      const rail = profile(lisbonPavement, x) + 3;
      box(x, rail - 12, 1, 10, dx < 2 || dx > 18 ? "#ad7a47" : "#ebbd5e");
      if (dx > 1 && dx < 19) box(x, rail - 14, 1, 2, cream);
      if ([3,4,5,8,9,10,13,14,15,17,18].includes(dx)) box(x, rail - 10, 1, 4, light === "night" ? "#efcc90" : "#7faaa5");
      if ([4,5,6,15,16,17].includes(dx)) box(x, rail - 2, 1, 2, ink);
      if (dx === 19) box(x,rail-5,1,1,cream);
    }
  } else if (city === "London") {
    const x=174+Math.floor(73*phase);
    const y=76;
    box(x,y-15,23,14,"#aa7069"); box(x+2,y-16,18,2,"#aa7069");
    for(const row of [y-13,y-7]) for(let dx=2;dx<17;dx+=5) box(x+dx,row,3,3,cream);
    box(x+4,y-1,4,2,ink); box(x+17,y-1,4,2,ink);
  } else if ((city === "Barcelona" || city === "Paris") && phase > .21 && phase < .51) {
    const y=65-Math.round((phase-.21)*16);
    const x = city === "Paris" ? 205 : 232;
    box(x,y,1,2,cream); box(x+1,y-2,2,1,cream);
  }
}

/** Neighbourhood details are laid out around the local landform and walking route. */
export function paintNeighbourhoodIdentity(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason, blossom?: { colour: string }) {
  const night=light==="night";
  const ink=night?"#374e59":"#516b65";
  const cream=night?"#b5a28a":"#e7d5ad";
  const green=season==="autumn"?"#af7e5d":night?"#658276":"#88a16f";
  const sea=night?"#53778b":"#92b9c3";
  const clear=night?"#a8b8b2":"#d4dfce";
  const lentil=night?"#a68a73":"#bc9d76";
  const tree=(x:number,y:number,h:number)=>{
    box(x,y-h+6,2,h-6,ink);
    box(x-6,y-h+2,14,7,green);box(x-3,y-h,8,5,green);
    if(blossom || season==="spring") for(const [dx,dy] of [[-4,4],[1,1],[5,5]]) box(x+dx,y-h+dy,2,1,blossom?.colour??"#d7afaa");
  };
  const ripples=(x:number,y:number,w:number)=>{
    box(x,y,w,90-y,sea);
    for(let i=x+3;i<x+w-5;i+=11) box(i,y+2+i%4,6,1,clear);
  };
  const posts=(x:number,y:number,n:number)=>{
    for(let i=0;i<n;i++) box(x+i*7,y,1,5,ink);
    box(x,y,n*7,1,cream);
  };
  switch (city) {
    case "Berlin":
      // A Späti frontage, Altbau bay and the elevated railway's iron braces.
      for(let x=8;x<96;x+=16) edge(box,[[x,56],[x+5,64],[x+10,56]],ink);
      box(187,58,27,3,cream); box(189,59,11,1,"#a67065"); box(202,59,9,1,"#71958a");
      box(190,64,5,4,night?"#edc789":"#86a99c"); box(201,63,7,6,ink);
      for(let y=34;y<55;y+=8) {box(239,y,12,1,cream);box(243,y+1,4,5,ink);}
      tree(177,70,19);
      break;
    case "Munich":
      band(box,[[164,67],[207,65],[269,70]],20,"#c4b397");
      awning(box,166,60,27,"#8e9c85",cream,ink); awning(box,209,59,22,"#aa8777",cream,ink);
      for(let x=174;x<229;x+=10) box(x,73,4,2,x%3?"#a58654":"#829970");
      break;
    case "Paris":
      // An angled café pavement and continuous Haussmann balconies.
      band(box,[[0,78],[76,77],[163,70],[269,70]],20,"#c5b99d");
      for(const x of [22,60,213,244]) {
        for(let y=40;y<64;y+=9) {box(x,y,15,1,ink);box(x+1,y+1,13,1,cream);}
      }
      awning(box,195,61,24,"#a87d73",cream,ink);
      box(201,74,8,1,ink);box(215,75,7,1,ink);
      tree(230,70,17);
      break;
    case "Rome":
      band(box,[[0,82],[42,78],[83,72],[151,72],[214,79],[269,81]],14,"#aa9b85");
      for(let x=8;x<263;x+=5) box(x,81+x%4,3,1,cream);
      for (const x of [70,221]) {
        edge(box,[[x,73],[x-3,54],[x+1,45]],ink);
        box(x-15,44,28,5,green);box(x-10,40,19,6,green);
      }
      break;
    case "Istanbul":
      ripples(0,79,99); ripples(109,81,161);
      posts(8,74,9);
      awning(box,200,62,20,"#a77b73",cream,ink);
      for(const x of [204,211,216]) {box(x,71,2,2,"#a96e57");box(x-1,73,4,1,"#b67653");box(x-2,74,6,1,cream);}
      break;
    case "Tokyo":
      // Narrow side street with shop signs, lanterns and utility cables.
      edge(box,[[0,25],[58,35],[96,32],[137,36]],ink);
      edge(box,[[0,30],[58,40],[96,37],[137,41]],ink);
      edge(box,[[213,37],[241,34],[269,29]],ink);
      edge(box,[[213,42],[241,39],[269,34]],ink);
      box(58,29,2,46,ink);box(137,32,1,41,ink);box(213,33,2,40,ink);
      for(const [x,y,tone] of [[40,49,"#a17a86"],[80,44,"#86a99e"],[214,43,"#b58a77"]] as const){
        box(x,y,6,15,tone); for(let j=2;j<13;j+=4) box(x+1,y+j,3,1,cream);
      }
      box(73,68,18,3,"#a87568");box(76,71,2,5,cream);box(86,71,2,5,cream);
      break;
    case "Los Angeles":
      band(box,[[0,73],[71,74],[129,77],[203,75],[269,74]],17,"#b8ab92");
      for(const [x,h] of [[16,31],[83,33],[216,28],[256,33]]) palm(box,x,76,h,green,ink);
      for(let x=120;x<200;x+=13) box(x,82,6,1,cream);
      break;
    case "Bangkok":
      ripples(117,73,153); posts(130,70,16);
      box(175,77,49,2,ink); box(179,75,34,2,cream);
      edge(box,[[171,77],[185,69],[205,69],[222,75]],lentil);
      awning(box,41,59,24,"#a88472",cream,ink);
      for(const x of [49,56,62]) box(x,70,3,2,green);
      break;
    case "Bali":
      for(let n=0;n<4;n++) {
        const y=55+n*6;
        band(box,[[0,y+3],[32,y],[66,y-2],[88,y-4]],2,n%2?clear:green);
      }
      palm(box,226,76,26,green,ink);
      for(const [x,y] of [[167,68],[180,72],[190,74]]) {box(x,y,4,3,cream);box(x+1,y-2,2,2,"#b99568");}
      break;
    case "New York":
      for(let y=65;y<74;y+=2) for(const x of [14,47,218]) box(x-(y-65),y,13+(y-65),1,lentil);
      for(const x of [17,224]) posts(x,74,5);
      box(209,76,4,5,ink);box(207,74,8,2,"#a17563");
      break;
    case "Mexico City":
      band(box,[[0,80],[62,76],[117,76],[155,71],[269,74]],18,"#b8ac90");
      tree(42,72,20);tree(193,72,27);tree(229,77,20);
      for(let x=102;x<157;x+=6) box(x,81+x%2,3,1,cream);
      break;
    case "Rio":
      band(box,[[0,79],[65,76],[118,76],[172,78],[269,73]],14,"#dfc99e");
      for(let x=0;x<270;x++) box(x,82+Math.round(3*Math.sin(x/8)),1,2,ink);
      palm(box,191,74,24,green,ink);
      break;
    case "Buenos Aires":
      band(box,[[0,75],[76,76],[127,72],[181,69],[269,71]],22,"#bdaf99");
      for(let x=83;x<185;x+=15) edge(box,[[x,88],[x+11,76]],cream);
      tree(205,72,21);tree(245,72,17);
      awning(box,30,61,23,"#8f857d",cream,ink);
      break;
    case "Cape Town":
      // Split the coast from the sloping Bo-Kaap pavement.
      ripples(176,80,94);
      for(const [x,y] of [[22,73],[51,70],[75,68],[96,69]]) {
        box(x,y,14,2,cream);box(x-1,y+2,16,2,lentil);
      }
      for(const x of [187,206,228,252]) {box(x,78,2,4,ink);box(x-3,76,8,3,green);box(x+1,75,2,2,"#ba8d81");}
      break;
    case "Kyoto":
      band(box,[[0,83],[61,82],[96,79],[161,74],[215,75],[269,79]],12,"#b1aa8d");
      for(let x=5;x<241;x+=9) box(x,84+x%3,4,1,cream);
      for(const [x,y] of [[61,68],[171,70],[215,73]]) {box(x,y,1,8,ink);box(x-2,y-2,5,4,"#be8d63");}
      break;
    case "Naples":
      edge(box,[[11,61],[63,66],[99,60]],ink);
      for(const [x,y] of [[25,63],[43,65],[61,66],[83,64]]) box(x,y,7,4,x%2?cream:"#a4948c");
      for(let x=3;x<96;x+=9) box(x,75+Math.floor(x/21),6,1,cream);
      break;
    case "Reykjavík":
      band(box,[[0,73],[80,74],[144,69],[216,71],[269,68]],24,season==="winter"?"#c2ceca":"#a6ac9c");
      const limestone = night ? "#a2a19a" : "#d4cec1";
      const shadow = night ? "#7d8b8b" : "#b9bcb4";
      // One stepped mass with vertical concrete ribs framing the central spire.
      box(108, 61, 58, 4, shadow);
      for (const [offset, top, width] of [[15, 44, 9], [9, 37, 8], [5, 31, 7]]) {
        for (const x of [137 - offset - width, 137 + offset]) {
          box(x, top, width, 61 - top, limestone);
          box(x + width - 2, top + 2, 1, 59 - top, shadow);
        }
      }
      box(132, 18, 11, 45, limestone);
      box(134, 14, 7, 4, limestone);
      box(136, 8, 2, 7, ink);
      box(146, 33, 1, 28, shadow);
      box(135, 27, 4, 3, ink);
      box(135, 43, 4, 7, night ? "#deb879" : ink);
      box(134, 55, 6, 8, ink);
      for(const x of [18,45,205,237]) for(let y=63;y<71;y+=2) box(x,y,12,1,cream);
      for(let x=11;x<252;x+=20) box(x,78+x%4,8,2,clear);
      break;
    case "Marrakech":
      band(box,[[0,75],[57,74],[99,70],[148,69],[201,72],[269,78]],18,"#c49b81");
      awning(box,20,61,30,"#a87375",cream,ink); awning(box,176,57,38,"#a58a69",cream,ink);
      for(let x=180;x<210;x+=8) {box(x,65,6,8,"#a46964");box(x,67,6,1,cream);box(x,71,6,1,ink);}
      break;
    case "Seoul":
      band(box,[[0,69],[40,68],[85,65],[124,66],[178,75],[269,79]],15,"#a7a48b");
      for(let x=18;x<157;x+=12) box(x,profile([[0,69],[85,65],[178,75]],x)+3,9,1,cream);
      tree(180,74,20); box(212,63,17,3,"#a37770");box(216,67,2,7,ink);
      break;
    case "Singapore":
      ripples(94,77,78); ripples(236,82,34);
      for(const [x,y] of [[185,71],[210,73],[237,75]]) palm(box,x,y,18,green,ink);
      awning(box,46,61,22,"#a97e71",cream,ink);box(49,72,13,1,cream);
      break;
    case "Sydney":
      ripples(65,70,138); posts(3,72,8);posts(205,68,8);
      edge(box,[[150,54],[160,44],[176,39],[194,43],[209,54]],ink);
      for(let x=154;x<209;x+=6) box(x,profile([[150,54],[176,39],[209,54]],x),1,55-profile([[150,54],[176,39],[209,54]],x),ink);
      box(150,55,60,1,cream);
      // The stepped granite podium ties the shell roofs to Bennelong Point.
      box(98,63,51,3,lentil); box(103,60,46,3,cream);
      for(const [x,y,width] of [[103,48,15],[114,41,20],[128,44,19],[139,50,12]]) {
        for(let row=0; row<61-y; row++) {
          const left=x-Math.floor(row*.48);
          box(left,y+row,Math.min(width,2+Math.floor(row*1.35)),1,cream);
          if(row>3) box(left,y+row,1,1,clear);
        }
      }
      break;
    case "Vancouver":
      ripples(137,82,133);
      for(const [x,y,h] of [[19,72,17],[54,69,20],[78,70,11],[243,76,22]]) {
        for(let row=0;row<h-3;row++) {const w=Math.floor(row*.45);box(x-w,y-h+row,w*2+1,1,green);}
        box(x,y-4,2,4,ink);
      }
      posts(150,77,11);
      break;
    case "Honolulu":
      ripples(102,80,168);band(box,[[0,77],[60,75],[109,75],[160,73],[231,76],[269,77]],5,"#dbbf95");
      for(const [x,h] of [[45,23],[104,17],[224,28]]) palm(box,x,76,h,green,ink);
      break;
    case "Lima":
      ripples(0,81,112);
      band(box,[[0,78],[39,73],[87,68],[135,67]],8,lentil);
      edge(box,[[0,79],[39,76],[87,73],[135,71]],cream);
      posts(9,74,12);
      break;
    case "Santiago":
      band(box,[[0,78],[78,74],[161,73],[269,78]],17,"#b4a990");
      for(const x of [27,64,117,185,235]) tree(x,74,17+x%6);
      for(let x=86;x<184;x+=12) box(x,83,7,1,cream);
      break;
    case "Dakar":
      ripples(143,80,127);
      band(box,[[0,71],[78,70],[119,72],[150,80]],16,"#c5aa81");
      awning(box,26,60,28,"#af796d",cream,ink); awning(box,69,61,27,"#9ba086",cream,ink);
      for(const x of [170,213,239]) {box(x,84,18,2,ink);box(x+2,83,14,1,"#b98b65");}
      break;
    case "Nairobi":
      band(box,[[0,74],[51,72],[100,69],[148,74],[269,76]],17,"#aab08b");
      for(const [x,y] of [[34,70],[77,68],[203,74]]) {
        edge(box,[[x,y],[x+3,y-17],[x-2,y-21]],ink);
        box(x-13,y-22,27,4,green);box(x-9,y-25,17,3,green);
      }
      awning(box,225,65,22,"#b29b6d",cream,ink);
      break;
    case "Mumbai":
      ripples(108,81,162);posts(118,75,19);
      awning(box,64,63,26,"#b68772",cream,ink);
      for(const x of [71,79,86]) box(x,74,4,2,"#cbad78");
      break;
    case "Auckland":
      ripples(112,76,158);
      for(const [x,y] of [[37,70],[63,72],[87,74]]) {
        box(x,y,14,2,cream);box(x+4,y+2,1,5,ink);box(x+10,y+2,1,5,ink);
      }
      edge(box,[[192,84],[192,66],[201,81],[192,81]],cream);
      box(187,84,19,2,ink);
      break;
  }
}
