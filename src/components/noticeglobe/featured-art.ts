import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Point = readonly [number, number];
type Profile = {
  ground: readonly Point[];
  culture: "kiosk" | "brick" | "market" | "terrace" | "boats" | "cycle" | "tiles" | "lanterns" | "shrine" | "brownstone" | "garden" | "beach" | "tram";
  detailX: number;
  plants: "linden" | "plane" | "palm" | "pine" | "reeds" | "fynbos" | "pots";
  bloom?: { months: readonly number[]; colour: string; form: "canopy" | "bed" };
};

const street = [[0, 51], [180, 51]] as const;
const featured: Partial<Record<CityArtwork, Profile>> = {
  Rome: { ground:[[0,53],[42,53],[83,49],[146,50],[180,52]], culture:"terrace", detailX:133, plants:"pine" },
  "Los Angeles": { ground:[[0,51],[52,51],[83,53],[130,51],[180,51]], culture:"garden", detailX:148, plants:"palm" },
  Vancouver: { ground:[[0,51],[72,51],[114,54],[180,54]], culture:"boats", detailX:111, plants:"pine" },
  Honolulu: { ground:[[0,49],[66,51],[180,52]], culture:"beach", detailX:112, plants:"palm" },
  Lima: { ground:[[0,53],[51,48],[134,48],[180,51]], culture:"tiles", detailX:125, plants:"pots" },
  Santiago: { ground:[[0,52],[72,49],[142,49],[180,52]], culture:"cycle", detailX:52, plants:"plane" },
  Dakar: { ground:[[0,48],[65,48],[109,51],[180,52]], culture:"market", detailX:121, plants:"palm" },
  Nairobi: { ground:[[0,52],[42,50],[150,50],[180,53]], culture:"market", detailX:126, plants:"fynbos" },
  Mumbai: { ground:[[0,50],[68,51],[108,52],[180,48]], culture:"market", detailX:147, plants:"palm" },
  Auckland: { ground:[[0,53],[49,51],[127,48],[180,50]], culture:"boats", detailX:127, plants:"pine" },
  Berlin: { ground: [[0,51],[57,51],[75,49],[116,49],[132,51],[180,51]], culture:"kiosk", detailX:136, plants:"linden" },
  Hamburg: { ground:[[0,50],[78,50],[94,48],[117,48],[130,51],[180,51]], culture:"brick", detailX:26, plants:"reeds" },
  Munich: { ground:[[0,51],[34,49],[122,49],[143,51],[180,51]], culture:"market", detailX:112, plants:"linden" },
  Paris: { ground:[[0,53],[34,51],[75,46],[106,45],[148,49],[180,52]], culture:"terrace", detailX:133, plants:"plane" },
  London: { ground:[[0,52],[46,52],[64,50],[180,50]], culture:"brownstone", detailX:19, plants:"plane" },
  Amsterdam: { ground:[[0,48],[56,48],[67,45],[91,41],[115,45],[124,48],[180,48]], culture:"cycle", detailX:43, plants:"reeds", bloom:{ months:[4,5],colour:"#d08c91",form:"bed" } },
  Copenhagen: { ground:[[0,50],[110,50],[134,52],[180,52]], culture:"cycle", detailX:137, plants:"reeds" },
  Lisbon: { ground:[[0,52],[31,49],[63,43],[93,38],[124,36],[152,28],[180,23]], culture:"tiles", detailX:47, plants:"pine" },
  Barcelona: { ground:[[0,49],[68,49],[123,52],[180,52]], culture:"tiles", detailX:130, plants:"palm" },
  Porto: { ground:[[0,54],[48,53],[97,49],[147,49],[180,51]], culture:"brick", detailX:36, plants:"pine" },
  Istanbul: { ground:[[0,53],[48,53],[88,50],[180,50]], culture:"market", detailX:135, plants:"pine" },
  Tokyo: { ground:street, culture:"lanterns", detailX:43, plants:"pots", bloom:{ months:[3,4],colour:"#e6b2be",form:"canopy" } },
  Vienna: { ground:[[0,52],[29,50],[154,50],[180,52]], culture:"tram", detailX:143, plants:"linden" },
  Bangkok: { ground:[[0,53],[54,53],[82,50],[180,50]], culture:"market", detailX:112, plants:"palm" },
  Bali: { ground:[[0,54],[47,52],[91,49],[132,48],[180,49]], culture:"shrine", detailX:106, plants:"palm" },
  "New York": { ground:[[0,53],[44,53],[67,50],[180,50]], culture:"brownstone", detailX:140, plants:"plane" },
  "Mexico City": { ground:[[0,52],[40,52],[63,50],[123,50],[156,53],[180,53]], culture:"garden", detailX:113, plants:"plane", bloom:{ months:[3,4],colour:"#ac92c3",form:"canopy" } },
  Rio: { ground:[[0,49],[64,49],[100,51],[180,52]], culture:"beach", detailX:140, plants:"palm" },
  "Buenos Aires": { ground:street, culture:"terrace", detailX:131, plants:"plane", bloom:{ months:[10,11],colour:"#b29ac2",form:"canopy" } },
  "Cape Town": { ground:[[0,52],[41,49],[95,49],[123,52],[180,52]], culture:"garden", detailX:144, plants:"fynbos" },
  Kyoto: { ground:[[0,52],[70,51],[111,49],[180,50]], culture:"lanterns", detailX:130, plants:"pine", bloom:{ months:[3,4],colour:"#e5b3c1",form:"canopy" } },
  Naples: { ground:[[0,51],[80,50],[125,52],[180,52]], culture:"terrace", detailX:146, plants:"pine" },
};

function pointAt(points: readonly Point[], x: number) {
  const pos = Math.max(0, Math.min(179, x));
  const i = points.findIndex(([end]) => end > pos);
  const [a, top] = points[i - 1];
  const [b, bottom] = points[i];
  return Math.round(top + (bottom - top) * (pos - a) / (b - a));
}

export function postcardPathHeight(city: CityArtwork, x: number) {
  return pointAt(featured[city]?.ground ?? street, x);
}

export function postcardBloom(city: CityArtwork, month: number, override?: PostcardSeason) {
  const bloom = featured[city]?.bloom;
  return bloom && (override ? override === "spring" : bloom.months.includes(month)) ? bloom : undefined;
}

function tower(box: PixelBox, x: number, top: number, width: number, stone: string, ink: string, clock?: string) {
  box(x, top, width, 43-top, stone);
  box(x-1, top+3, width+2, 2, ink);
  box(x+Math.floor(width/2), top-4, 1, 4, ink);
  if (clock) {
    box(x+2,top+7,width-4,width-4,clock);
    box(x+Math.floor(width/2),top+8,1,3,ink);
  }
  for (let y=top+17; y<40; y+=6) box(x+2,y,width-4,1,ink);
}

export function drawFeaturedLandmark(box: PixelBox, city: CityArtwork, light: PostcardLight) {
  const night = light === "night";
  const stone = night ? "#899692" : "#b9a98e";
  const ink = night ? "#536e79" : "#55777b";
  const lit = night ? "#e6bf78" : "#eaddb5";
  switch (city) {
    case "Rome": // Colosseum: weathered, stepped arcades
      for (let x=64; x<125; x++) {
        const y=x<98?16+Math.floor((x-64)/8):22+Math.floor((x-98)/4);
        box(x,y,1,43-y,stone);
      }
      for(let y=22;y<41;y+=7) for(let x=69;x<120-(31-y);x+=7){
        box(x+1,y,2,1,ink);box(x,y+1,4,4,ink);if(night) box(x+1,y+3,2,1,lit);
      }
      break;
    case "Los Angeles": // Griffith Observatory on the ridge above Los Feliz
      box(65,23,53,8,stone);
      for(const [x,y,w] of [[74,18,8],[91,14,12],[108,18,7]]){
        box(x,y,w,7,lit);box(x+1,y-2,w-2,2,lit);box(x+3,y-3,w-6,1,stone);
      }
      box(65,29,53,2,ink);box(91,26,10,3,lit);
      break;
    case "Vancouver": // Canada Place's sails at the harbour
      for (let sail = 0; sail < 4; sail++) for (let row = 0; row < 12; row++)
        box(69 + sail * 10, 23 + row, 2 + Math.floor(row / 2), 1, lit);
      box(65,35,48,3,ink);
      break;
    case "Honolulu": // Diamond Head's sloping crater rim
      for (let x=96; x<172; x++) {
        const y=x<137 ? 30-Math.floor((x-96)/4) : 21+Math.floor((x-137)/3);
        box(x,y,1,39-y,ink);
      }
      break;
    case "Lima": // Lighthouse on the Miraflores cliffs
      tower(box,95,21,8,stone,ink);
      box(94,18,10,3,lit);box(96,15,6,3,ink);box(95,29,8,3,ink);
      break;
    case "Santiago": // Gran Torre against the Andes
      tower(box,113,8,10,night?"#7d929a":"#9dabad",ink);
      box(113,8,10,3,lit);box(119,11,1,21,lit);
      break;
    case "Nairobi": // KICC cylindrical tower and rooftop helipad
      tower(box,81,15,11,stone,ink);
      box(78,13,17,3,lit);box(81,11,11,2,ink);
      break;
    case "Mumbai": // Gateway of India facing the harbour
      box(79,20,36,22,stone);box(88,16,18,4,ink);box(92,27,10,15,ink);
      box(94,25,6,2,ink);box(78,17,4,7,stone);box(112,17,4,7,stone);
      break;
    case "Auckland": // Sky Tower
      box(111,4,1,13,ink);box(108,17,7,3,lit);box(109,20,5,3,ink);box(111,23,2,19,ink);
      break;
    case "Hamburg": { // Elbphilharmonie above its brick warehouse base
      for (let x=96; x<147; x++) {
        const roof = 12 + Math.round(6 * Math.sin((x-96)/8));
        box(x,roof,1,32-roof,night ? "#6e8d9a" : "#91b5bd");
        if (x%5===0) box(x,roof+4,1,11,lit);
      }
      box(96,32,51,10,night?"#8e726a":"#b77f68"); box(96,32,51,1,ink);
      break;
    }
    case "Munich": // Twin onion domes of the Frauenkirche
      for (const [x,y] of [[73,17],[89,13]]) {
        tower(box,x,y,10,night?"#8c7775":"#bc8978",ink,lit);
        box(x-2,y-2,14,4,ink); box(x,y-5,10,3,ink); box(x+3,y-7,4,2,ink);
      }
      break;
    case "London": {
      tower(box,91,11,11,stone,ink,lit);
      box(94,8,5,4,ink);box(96,3,1,6,ink);
      for(let x=69;x<123;x+=5) box(x,35,3,7,stone);
      break;
    }
    case "Amsterdam": // Westerkerk and a stepped gable either side of the canal
      tower(box,86,11,9,stone,ink,lit);
      box(87,8,7,2,ink);box(89,5,3,4,ink);
      break;
    case "Copenhagen": // The spiral spire of Vor Frelsers Kirke
      tower(box,91,25,11,stone,ink);
      for(let y=8;y<25;y++) {
        const width=2+Math.floor((y-8)/4);
        box(96-Math.floor(width/2),y,width,1,y%4===0?lit:ink);
      }
      break;
    case "Lisbon": { // Ponte 25 de Abril on the Tagus horizon
      const red=night?"#a07e77":"#b57e6d";
      for (let x=0;x<73;x++) {
        const y=20+Math.round((1-((x-36)/36)**2)*9);
        box(x,y,1,1,red);
        if(x%6===0) box(x,y,1,35-y,red);
      }
      box(0,35,73,2,red);box(6,17,2,22,red);box(65,17,2,22,red);
      break;
    }
    case "Vienna": // Stephansdom's narrow spire and patterned roof
      for(let y=7;y<40;y++) {
        const span=1+Math.floor((y-7)/6);
        box(90-span,y,2*span+1,1,ink);
        if(y%5===0) box(90,y,1,1,lit);
      }
      for(let x=53;x<85;x++) {
        const y=20+Math.round((x-53)/2);
        box(x,y,1,39-y,(x%6<3)?stone:ink);
      }
      break;
    case "Bangkok": // Wat Arun above the Chao Phraya
      for (const [x,y,base] of [[105,10,16],[91,23,9],[119,23,9]]) {
        for(let row=y;row<40;row++){
          const half=Math.max(1,Math.floor(base*(row-y)/(40-y)/2));
          box(x-half,row,half*2+1,1,row%4===0?lit:stone);
        }
      }
      break;
    case "Bali": // A split candi bentar gateway against the rice terraces
      for(let row=0;row<21;row++){
        const span=2+Math.floor(row/5);
        box(78-span,18+row,span,1,row%4===0?ink:stone);
        box(91,18+row,span,1,row%4===0?ink:stone);
      }
      break;
    case "New York": // Chrysler Building's tiered metal crown
      tower(box,113,22,14,night?"#87959a":"#96a6a8",ink);
      for(let tier=0;tier<5;tier++) box(113+tier,20-tier*2,14-tier*2,2,tier%2===0?lit:ink);
      box(119,4,1,9,ink);
      box(35,16,7,5,ink);box(36,15,5,1,stone);box(36,21,1,3,ink);box(41,21,1,3,ink);
      break;
    case "Mexico City": // Bellas Artes, with its low, warm central dome
      box(53,29,60,11,stone);box(58,26,50,3,lit);
      for(let row=0;row<9;row++) box(77-row,16+row,12+row*2,1,row%3===0?lit:night?"#b09470":"#cf9b64");
      box(82,12,2,4,ink);
      for(let x=58;x<110;x+=7) box(x,32,2,6,ink);
      break;
    case "Buenos Aires": // The Obelisco and a broad avenue
      box(85,10,3,32,stone);box(86,7,1,4,lit);box(84,39,5,2,ink);
      break;
    case "Rio": // Christ the Redeemer on a separate ridge from Sugarloaf
      box(67,21,12,2,lit);box(72,18,3,8,lit);box(73,16,1,2,lit);box(71,26,5,2,stone);
      break;
    case "Kyoto":
      for(let i=0;i<5;i++){
        const width=7+i*4, y=12+i*5;
        box(87-Math.floor(width/2),y,width,2,ink);
        box(86-i,y+2,3+i*2,3,stone);
      }
      break;
  }
}

export function drawFeaturedForeground(box: PixelBox, city: CityArtwork, light: PostcardLight, season: PostcardSeason, bloom: ReturnType<typeof postcardBloom>) {
  const profile=featured[city];
  if (!profile) return;
  const night=light==="night";
  const rim=night?"#657f7c":"#8ca39a";
  const paving=night?"#9b9e8d": city==="Lisbon" || city==="Porto" ? "#e1cbb0" : city==="Rio" ? "#e8d6a9" : "#dfd7bf";
  const ink="#526e69", gold=night?"#eac17f":"#c89c69", brick=night?"#927772":"#bd8e79";
  for(let x=0;x<180;x++){
    const y=postcardPathHeight(city,x);
    box(x,y-3,1,1,rim);
    box(x,y-2,1,4,paving);
    if((x+y)%11===0) box(x,y,1,1,rim);
  }
  const bank=[16,110,161];
  const evergreen=["palm","pine","reeds","fynbos","pots"].includes(profile.plants);
  const foliage = night?"#688378":season==="autumn"&&!evergreen?"#cba774":season==="dry"?"#a5a374":"#88a887";
  for(const x of bank){
    const y=postcardPathHeight(city,x)-5;
    if(profile.plants==="palm"){
      box(x,y-11,1,11,ink); box(x-5,y-12,11,2,foliage);
      box(x-3,y-13,6,1,foliage); box(x-5,y-10,2,1,foliage); box(x+4,y-10,2,1,foliage);
    }else if(profile.plants==="pine"){
      box(x,y-9,1,9,ink);box(x-5,y-11,11,2,foliage);box(x-3,y-13,7,2,foliage);
    }else if(profile.plants==="reeds"||profile.plants==="fynbos"||profile.plants==="pots"){
      for(let i=-3;i<=3;i+=2) box(x+i,y-4+(i%3),1,4,foliage);
      box(x-4,y,9,2,profile.plants==="pots"?brick:foliage);
    }else{
      box(x,y-7,1,8,ink);
      if(season==="winter"){box(x-3,y-7,7,1,ink);box(x-3,y-9,1,2,ink);}
      else{
        const leaf=bloom?.form==="canopy"?bloom.colour:foliage;
        box(x-4,y-11,9,5,leaf);box(x-2,y-13,5,2,leaf);box(x-1,y-9,6,1,foliage);
      }
    }
  }
  if(bloom?.form==="bed"){
    for(const x of [25,31,37,141,147,153]){
      const y=postcardPathHeight(city,x)-5;
      box(x,y-2,1,3,foliage);box(x-1,y-4,3,2,x%2?bloom.colour:gold);
    }
  }
  const x=profile.detailX,y=postcardPathHeight(city,x)-4;
  switch(profile.culture){
    case "tiles": case "brick":
      for(let i=0;i<13;i+=3) box(x+i,y-2+(i%2),2,1,profile.culture==="tiles"?ink:brick);
      box(x,y-6,9,2,gold);box(x+1,y-4,1,4,ink);box(x+7,y-4,1,4,ink);
      break;
    case "cycle":
      box(x,y-2,3,3,ink);box(x+7,y-2,3,3,ink);box(x+2,y-2,6,1,gold);box(x+4,y-4,4,1,ink);
      box(x+13,y-1,7,1,brick);break;
    case "brownstone":
      for(let i=0;i<5;i++) box(x+i*2,y-i,3,1,brick);
      box(x+10,y-7,1,6,ink);box(x+5,y-7,6,1,ink);break;
    case "lanterns": case "shrine":
      box(x,y-10,1,10,ink);box(x+8,y-10,1,10,ink);box(x-2,y-11,13,2,brick);
      box(x+3,y-8,3,4,gold);box(x+11,y-1,3,2,brick);break;
    case "garden": case "beach":
      box(x,y-7,12,2,profile.culture==="beach"?brick:gold);box(x+5,y-5,1,5,ink);
      box(x+1,y-2,3,2,foliage);box(x+8,y-2,2,2,night?gold:paving);break;
    default:
      box(x,y-8,12,2,brick);box(x+1,y-8,2,2,paving);box(x+5,y-8,2,2,paving);
      box(x+1,y-6,1,6,ink);box(x+10,y-6,1,6,ink);box(x+2,y-2,8,2,gold);
      box(x+4,y-4,2,2,paving);box(x+7,y-4,2,2,foliage);
  }
}

export function drawFeaturedAmbience(box: PixelBox, city: CityArtwork, light: PostcardLight, elapsed: number, bloom: ReturnType<typeof postcardBloom>) {
  const profile=featured[city];
  if(!profile || elapsed>6800) return;
  const frame=Math.floor(elapsed/145);
  const x=profile.detailX;
  const y=postcardPathHeight(city,x)-4;
  if (bloom && frame%4!==0) {
    box(25+frame,23+frame%17,1,1,bloom.colour);
    box(121-frame,29+frame%13,2,1,bloom.colour);
  }
  switch(profile.culture){
    case "tram":
      if(frame>8&&frame<41){
        const left=8+2*frame;
        box(left,42,18,6,"#a36b68");box(left+2,43,12,2,"#e5cead");box(left+2,48,13,1,"#526e69");
      } break;
    case "cycle":
      if(frame>9&&frame<35){
        const left=97+frame;
        const row=postcardPathHeight(city,left)-2;
        box(left,row,2,2,"#526e69");box(left+5,row,2,2,"#526e69");box(left+1,row-2,5,1,"#b38d75");
      } break;
    case "kiosk": case "terrace": case "market":
      if(frame%16<7) box(x+4+frame%2,y-5-frame%7,1,2,light==="night"?"#d5c9ab":"#eee2cb");
      break;
    case "lanterns":
      if(light==="night"&&frame%5<3) box(x+4,y-7,1,2,"#f1cd86"); break;
    case "beach": case "brick": case "boats":
      box(11+frame*2,57+frame%2,5,1,light==="night"?"#88a7ab":"#bbd2cc"); break;
    case "shrine": case "garden": case "tiles": case "brownstone":
      if(frame>12&&frame<27) box(x-9+frame,y-5-frame%3,2,1,"#ceb178");
  }
}
