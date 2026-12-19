import { paintPostcardSky, type PostcardSky } from "./postcard-sky";
import { paintPostcardMoon } from "./city-life";
import type { PixelBox } from "./city-cultural-art";
import type { CityArtwork } from "./city-registry";
import { drawTwilightSky, type PostcardLight, type PostcardSeason } from "./postcard-world";

type Reference = "Berlin" | "Naples" | "Kyoto" | "Bali" | "New York" | "Rio";
type Point = readonly [number, number];
type Paint = { box: PixelBox; blossoms: boolean; night: boolean; season: PostcardSeason; sky: string; ink: string; trim: string; lit: string };
const paths: Record<Reference, readonly Point[]> = {
  Berlin: [[0,52],[50,52],[65,50],[142,50],[180,52]],
  Naples: [[0,42],[30,44],[61,49],[89,54],[141,54],[180,53]],
  Kyoto: [[0,54],[28,54],[57,53],[88,49],[140,48],[180,50]],
  Bali: [[0,54],[31,54],[63,50],[95,47],[135,46],[180,48]],
  "New York": [[0,53],[46,53],[98,52],[180,52]],
  Rio: [[0,50],[59,50],[100,52],[180,53]],
};

export function isReferenceScene(city: CityArtwork): city is Reference {
  return Object.prototype.hasOwnProperty.call(paths, city);
}

function heightAt(points: readonly Point[], x: number) {
  const pos = Math.max(0, Math.min(179, x));
  const index = points.findIndex(([end]) => end > pos);
  const [left, top] = points[index - 1];
  const [right, next] = points[index];
  return Math.round(top + (next - top) * (pos - left) / (right - left));
}

export function referencePathHeight(city: Reference, x: number) {
  return heightAt(paths[city], x);
}

function land(box: PixelBox, points: readonly Point[], floor: number, colour: string) {
  for (let x = points[0][0]; x < points.at(-1)![0]; x++) {
    const y = heightAt(points, x);
    if (y < floor) box(x, y, 1, floor - y, colour);
  }
}

function water({box,night}: Paint, top: number, tint = "#8ab8bd") {
  box(0,top,180,60-top,night?"#416879":tint);
  for (let x=2;x<176;x+=13) {
    box(x,top+2+x%4,6,1,night?"#789494":"#c0d8cf");
    if (night && x%3===0) box(x+2,top+3+x%4,2,1,"#b6a686");
  }
}

function foliage({box,night,season,blossoms:pBlossoms}: Paint, x: number, y: number, style: "tree" | "pine" | "palm" | "blossom") {
  const winter = season==="winter" && (style==="tree" || style==="blossom");
  const bloom = pBlossoms && season==="spring" && style==="blossom";
  const deciduous = style === "tree" || style === "blossom";
  const leaf = night ? bloom?"#ad819c":season==="autumn"&&deciduous?"#a28363":"#597e70"
    : bloom ? "#e5aabc" : season==="autumn"&&deciduous ? "#b47753" : season==="dry" ? "#a3a168" : "#7da27c";
  const crown = night ? "#9ba37e" : bloom?"#f3c9ce":season==="autumn"&&deciduous?"#d7a563":"#afc18f";
  box(x,y-10,2,10,night?"#685e53":"#8a7057");
  if (winter) {
    box(x-4,y-8,10,1,"#897a69");box(x-5,y-11,1,4,"#897a69");box(x+6,y-12,1,5,"#897a69");
  } else if (style==="palm") {
    box(x-6,y-11,14,2,leaf);box(x-3,y-13,8,2,crown);
    box(x-7,y-9,3,1,leaf);box(x+6,y-9,3,1,leaf);
  } else if (style==="pine") {
    box(x-6,y-12,13,3,leaf);box(x-4,y-14,9,2,crown);
  } else {
    box(x-5,y-13,12,7,leaf);box(x-3,y-15,8,2,crown);box(x-4,y-10,2,2,crown);box(x+4,y-12,2,2,crown);
  }
}

function facade(p: Paint, x:number,y:number,w:number,foot:number,wall:string,style:"balcony"|"timber"|"stoop"|"altbau") {
  const {box,night,ink,trim,lit,season}=p;
  box(x,y,w,foot-y,ink);box(x+1,y+1,w-2,foot-y-1,wall);
  if(style==="timber"){
    for(let i=0;i<5;i++) box(x-3+i*2,y-1-i,w+6-i*4,1,i%2?trim:ink);
    box(x-2,y,w+4,2,ink);
  }else if(style==="stoop"){
    box(x-1,y-2,w+2,2,ink);box(x+1,y-3,w-2,1,trim);
    for(let i=0;i<5;i++) box(x-2+i,foot-1-i,7-i,1,trim);
  }else{
    box(x-1,y-1,w+2,2,trim);
    box(x+2,y-3,w-4,2,ink);
  }
  if(season==="winter" && (style==="altbau"||style==="stoop"||style==="timber")) box(x,y-2,w,1,night?"#b8c5c6":"#edf0e3");
  for(let row=y+5;row<foot-6;row+=7) {
    for(let col=x+4;col<x+w-4;col+=7) {
      if(style==="timber"){
        box(col-1,row,6,5,ink);box(col,row+1,4,3,night?lit:trim);box(col+1,row,1,5,ink);
      }else{
        box(col+1,row-1,2,1,trim);box(col,row,4,5,ink);box(col+1,row+1,2,3,night && (col+row)%4!==0?lit:trim);
        if(style==="balcony") {
          box(col-2,row+4,8,1,ink);box(col-1,row+5,6,1,trim);
          box(col-1,row+1,1,3,trim);box(col+4,row+1,1,3,trim);
        } else if (style==="altbau") box(col-1,row+5,6,1,trim);
        if(season==="spring" && row>25 && (style==="altbau"||style==="balcony")) {
          box(col,row+4,4,1,"#7da47a");box(col+1,row+3,1,1,"#e3a8a2");
        }
      }
    }
  }
  if(style==="stoop") for(let floor=y+9;floor<foot-5;floor+=7){
    box(x+w-4,floor,5,1,ink);box(x+w-1,floor,1,4,ink);box(x+w-2,floor+3,1,3,ink);
  }
  if (style!=="stoop") box(x+w-6,foot-5,3,5,ink);
}

function stall(p:Paint,x:number,y:number,awning:string,kind:"cafe"|"pizza"|"drink"|"kiosk") {
  const {box,night,trim,ink,lit}=p;
  box(x,y-11,17,10,night?"#8b7b68":"#c4a381");
  box(x-1,y-12,19,3,awning);
  for(let i=1;i<17;i+=4) box(x+i,y-12,2,3,trim);
  box(x+2,y-8,13,4,night?lit:ink);
  box(x+2,y-4,13,2,trim);
  if(kind==="pizza") {
    box(x+4,y-5,5,2,"#e7b66b");box(x+5,y-5,1,1,"#aa7257");box(x+7,y-4,1,1,"#aa7257");
  } else if(kind==="drink"||kind==="cafe") {
    for(const dx of [3,8,12]) box(x+dx,y-6,2,2,"#e7d5ad");
  } else {
    box(x+3,y-7,1,3,"#a4b586");box(x+8,y-7,1,3,"#e3b976");box(x+12,y-7,1,3,"#d4a0a4");
  }
}

function lantern(p:Paint,x:number,y:number) {
  const {box,night,ink,lit}=p;
  box(x,y-9,1,9,ink);box(x,y-9,4,1,ink);
  box(x+2,y-8,3,2,night?lit:"#c2a073");
  if(night) box(x+1,y-6,5,1,"#a29170");
}

function route(p:Paint,city:Reference,fill:string,variant="stone") {
  const {box,season,night}=p;
  for(let x=0;x<180;x++){
    const y=referencePathHeight(city,x);
    box(x,y-2,1,5,fill);
    if(variant==="wave") {
      const row = y + Math.round(2*Math.sin(x/6));
      box(x,row,1,1,night?"#556a6d":"#607876");
    } else if((x+y)%11===0) box(x,y+1,1,1,night?"#66736b":"#aeab95");
    if(season==="winter" && ["Berlin","New York","Kyoto"].includes(city) && x%13<5)
      box(x,y-2,1,1,night?"#adbec1":"#edeee1");
  }
  if(season==="spring"){
    for(const x of [15,44,114,155]){
      const y=referencePathHeight(city,x)-2;
      if(city==="Bali"||city==="Rio") continue;
      box(x,y-2,1,2,"#86a274");box(x-1,y-3,3,1,city==="Kyoto"?"#efb3bf":"#d9b77f");
    }
  }
}

const artwork: Record<Reference, (p:Paint)=>void> = {
  Berlin(p) {
    const {box,night,ink,trim,lit}=p;
    box(0,39,180,21,night?"#687e70":"#abc095");
    box(108,11,2,21,ink);box(105,16,8,5,trim);box(108,5,1,11,night?lit:ink);
    box(72,29,43,12,night?"#8d8a78":"#d8c6a1");
    for(let x=76;x<111;x+=6) box(x,31,2,11,ink);
    box(71,27,45,2,trim);box(80,24,27,3,trim);box(91,21,6,3,night?lit:ink);
    facade(p,8,22,25,48,night?"#87877b":"#ceab89","altbau");
    facade(p,34,17,31,49,night?"#82948b":"#c4c6a2","altbau");
    facade(p,124,20,28,48,night?"#85918a":"#d9caab","altbau");
    facade(p,153,16,27,49,night?"#918276":"#d2ac90","altbau");
    box(0,31,67,4,night?"#748a86":"#a8b8a0");
    box(0,31,67,1,ink);
    box(0,35,67,2,ink);
    for(let x=4;x<66;x+=11) {box(x,37,2,12,ink);box(x-1,39,4,1,trim);}
    foliage(p,69,48,"tree");foliage(p,116,48,"tree");
    stall(p,128,49,"#71958a","kiosk");
    lantern(p,155,48);
    route(p,"Berlin",night?"#a79c86":"#dcd0b5");
  },
  Naples(p) {
    const {box,night,ink,trim,lit}=p;
    water(p,40,"#80b3bc");
    land(box,[[84,37],[98,34],[109,27],[119,22],[128,23],[137,23],[149,29],[163,34],[180,37]],40,night?"#74888a":"#a1a99a");
    land(box,[[0,24],[23,28],[44,34],[71,42],[90,49],[180,54]],60,night?"#958774":"#d7b78e");
    facade(p,0,13,24,40,night?"#9a8175":"#d6a58e","balcony");
    facade(p,23,20,25,44,night?"#a89980":"#ebcfa7","balcony");
    facade(p,48,28,22,47,night?"#7f9189":"#b9bf98","balcony");
    facade(p,71,35,20,51,night?"#a18c78":"#cc9b7c","balcony");
    box(23,26,25,1,ink);
    box(29,27,4,5,trim);box(39,27,5,4,night?"#b9a2a3":"#deb2a9");
    foliage(p,101,51,"pine");foliage(p,165,51,"pine");
    box(123,44,23,1,lit);box(128,46,16,1,night?"#958e78":"#c7d4be");
    stall(p,139,52,"#b07466","pizza");
    route(p,"Naples",night?"#af9b80":"#edceb0");
  },
  Kyoto(p) {
    const {box,night,ink,trim,lit}=p;
    land(box,[[0,30],[22,22],[37,25],[64,14],[84,24],[106,19],[121,24],[149,17],[180,27]],58,night?"#667f82":"#9eb7a2");
    land(box,[[0,40],[42,32],[85,36],[121,28],[153,32],[180,29]],58,night?"#648777":"#a9bf99");
    for(let tier=0;tier<5;tier++){
      const left=104-tier*2,y=12+tier*5,w=8+tier*4;
      box(left-2,y,w+4,2,ink);box(left,y+2,w,3,night?"#917c70":"#ba947c");
      box(left+Math.floor(w/2),y+2,2,2,night?lit:trim);
    }
    box(108,8,1,4,ink);
    facade(p,5,34,30,52,night?"#9b8b77":"#c8af90","timber");
    facade(p,36,30,27,49,night?"#9b8973":"#d3b798","timber");
    facade(p,143,32,31,46,night?"#a9967d":"#c4a889","timber");
    const gate=night?"#ba806e":"#bb7460";
    box(77,30,22,2,gate);box(80,34,16,2,gate);box(82,31,2,15,gate);box(92,31,2,15,gate);
    foliage(p,72,48,"blossom");foliage(p,132,46,"blossom");foliage(p,172,46,"pine");
    lantern(p,64,49);lantern(p,137,46);
    route(p,"Kyoto",night?"#aaa189":"#d9cdb1");
  },
  Bali(p) {
    const {box,night,season,ink,trim}=p;
    const green=night?"#627f6d":season==="dry"?"#a8ab71":"#97b27b";
    const bright=night?"#87a086":season==="dry"?"#c3bd84":"#b3c58a";
    land(box,[[0,35],[35,26],[69,14],[83,18],[105,28],[135,27],[180,21]],60,night?"#6a8a85":"#a1bba5");
    for(const [x,y,w] of [[48,25,94],[34,31,97],[22,37,99],[8,43,88],[0,49,70]]){
      box(x,y,w,6,green);box(x,y,w,1,bright);
      for(let col=x+2;col<x+w-3;col+=5) box(col,y+3,2,1,bright);
      if(season==="lush") box(x+3,y+1,Math.floor(w*.55),1,night?"#88a79d":"#b5cec2");
    }
    facade(p,113,31,24,45,night?"#93836f":"#bca88a","timber");
    facade(p,151,29,25,46,night?"#8c7c69":"#bea084","timber");
    for(let row=0;row<17;row++){
      const width=3+Math.floor(row/4);
      box(75-width,27+row,width,1,row%4===0?ink:trim);
      box(86,27+row,width,1,row%4===0?ink:trim);
    }
    foliage(p,105,46,"palm");foliage(p,142,45,"palm");foliage(p,175,46,"palm");
    box(90,43,5,1,"#b78869");box(91,42,1,1,"#e4bc86");box(93,42,1,1,"#d5a39a");
    route(p,"Bali",night?"#a99d79":"#d7bf9c");
  },
  "New York"(p) {
    const {box,night,ink,trim,lit}=p;
    box(0,38,180,22,night?"#606f70":"#b9b29d");
    for(const [x,y,w] of [[6,17,13],[25,13,18],[48,19,14],[72,10,20],[100,16,11],[126,8,16],[150,18,14],[169,23,11]]){
      box(x,y,w,37-y,night?"#7a8995":"#a0b1ad");
      for(let row=y+3;row<34;row+=4) for(let col=x+2;col<x+w-2;col+=4) box(col,row,1,2,night && (row+col)%3?lit:trim);
    }
    for(let i=0;i<5;i++) box(126+i,7-i,16-i*2,1,trim);
    box(133,2,1,3,night?lit:ink);
    for(const x of [40,110]) {
      box(x,14,7,4,ink);box(x+1,13,5,1,trim);box(x+1,18,1,3,ink);box(x+5,18,1,3,ink);
    }
    for(const [x,y,w,colour] of [[2,25,28,"#bc8b72"],[30,22,24,"#a77f68"],[54,27,25,"#c49b81"],[126,24,27,"#ba8974"],[153,27,24,"#c89e84"]] as const){
      facade(p,x,y,w,47,night?"#947a70":colour,"stoop");
    }
    stall(p,95,49,"#d0a45f","drink");
    lantern(p,84,48);lantern(p,116,48);
    box(0,47,180,4,night?"#7f8276":"#bdb19a");
    route(p,"New York",night?"#a79b85":"#dad0b9");
    for(let x=0;x<180;x+=16) box(x,57,7,1,night?"#9c9885":"#e7dac0");
  },
  Rio(p) {
    const {box,night,ink,trim,lit}=p;
    water(p,33,"#79afba");
    land(box,[[63,33],[73,27],[82,26],[92,28],[102,32],[112,33],[118,25],[126,16],[130,13],[136,14],[141,19],[146,27],[158,33]],35,night?"#64817f":"#86a691");
    land(box,[[1,33],[16,23],[25,21],[33,25],[45,31],[57,33]],35,night?"#6e8682":"#a6b69b");
    box(23,17,12,1,night?lit:trim);box(28,14,2,6,night?lit:trim);
    for(const [x,y,w] of [[3,25,15],[19,28,11],[31,24,14],[47,28,12]]) {
      box(x,y,w,36-y,night?"#85948a":"#c1bea0");
      for(let row=y+2;row<35;row+=4) box(x+2,row,w-4,1,night?lit:trim);
    }
    land(box,[[0,38],[42,39],[92,43],[127,45],[180,46]],60,night?"#b0a380":"#ead3a0");
    for(const x of [13,45,70,153,169]) foliage(p,x,46+x%3,"palm");
    stall(p,139,49,night?"#ac826e":"#c69472","drink");
    for(const [x,y,colour] of [[91,42,"#c68f7f"],[104,43,"#91ada3"],[114,44,"#c9ac75"]] as const){
      box(x,y-3,9,2,colour);box(x+4,y-4,2,1,colour);box(x+4,y-1,1,4,ink);
    }
    route(p,"Rio",night?"#c0b596":"#f0dec1","wave");
  },
};

export function drawReferenceScene(box: PixelBox, city: Reference, light: PostcardLight, season: PostcardSeason, blossoms = false, atmosphere?: PostcardSky) {
  const night=light==="night";
  const sky=night?"#39566d":light==="evening"?"#d9b3a5":light==="morning"?"#c8dcd3"
    :season==="summer"?"#a8d1d6":season==="winter"?"#c5d6dc":"#b4d7da";
  const p={box,night,season,blossoms,sky,ink:night?"#435d62":"#526f69",trim:night?"#c1b399":"#ecddbb",lit:"#f1cb85"};
  if (atmosphere) paintPostcardSky(box, 180, 60, 33, atmosphere);
  else {
    box(0,0,180,60,sky);
    const horizons = night ? "#567589" : season==="autumn" ? "#e1c4aa" : season==="summer" ? "#d4dfcb" : "#c5dcd5";
    box(0,16,180,24,horizons);
    drawTwilightSky(box, light);
  }
  if(night){
    for(const [x,y] of [[8,7],[37,5],[67,10],[83,5],[120,8],[148,6],[171,12]])box(x,y,1,1,"#e8d4a0");
    paintPostcardMoon(box, 144 + city.length, 6);
  }else{
    box(142,9,18,1,atmosphere?.cloudEdge ?? "#e1e9db");box(145,8,10,1,atmosphere?.cloud ?? "#e1e9db");
    box(23,7,13,1,atmosphere?.cloudEdge ?? "#deebdf");box(27,6,7,1,atmosphere?.cloud ?? "#deebdf");
    if(season==="summer") {box(164,4,5,5,"#f1dab0");box(165,3,3,7,"#f1dab0");}
  }
  artwork[city](p);
}

export function drawReferenceMotion(box:PixelBox,city:Reference,light:PostcardLight,season:PostcardSeason,elapsed:number,blossoms = false, previous = false) {
  const night=light==="night";
  const time=elapsed/1000;
  if(city==="Berlin" && time>.8 && time<4.2) {
    const x=Math.round(-34+(time-.8)*30);
    const railway = (left: number, y: number, width: number, height: number, colour: string) => {
      const start = Math.max(0, left);
      const end = Math.min(67, left + width);
      if (end > start) box(start, y, end - start, height, colour);
    };
    railway(x,24,48,7,"#dabe68");railway(x,30,47,1,"#a27453");
    for(let i=2;i<45;i+=6) railway(x+i,25,4,3,night?"#e8d09a":"#648d8b");
    railway(x+46,27,2,2,"#fff0c1");
  }
  if(city==="Naples") {
    const wave=Math.round(Math.sin(time*2));
    box(29,29+wave,4,2,night?"#d0ba9e":"#e4d3b1");
    box(39,28-wave,5,2,night?"#b9a2a3":"#dba991");
    if(time>2 && time<5) {
      const x=Math.round(87+(time-2)*19);
      const y=referencePathHeight(city,x);
      box(x,y-3,7,2,"#8b9b8b");box(x+2,y-5,2,3,"#b5826a");box(x,y-1,2,2,"#526661");box(x+5,y-1,2,2,"#526661");
    }
    box(148+Math.floor(time)%2,37-Math.floor(time*5)%4,1,2,night?"#e2cfad":"#eee5cf");
  }
  if(city==="New York" && time>1 && time<(previous?8:11)) {
    const x=Math.round(-22+(time-1)*(previous?25:21));
    box(x,55,18,4,"#d9ac54");box(x+3,53,10,3,"#e0b766");
    box(x+5,54,6,1,night?"#f2d89e":"#7f9690");box(x+2,59,3,1,"#455963");box(x+13,59,3,1,"#455963");
  }
  if(city==="Rio"||city==="Bali") {
    const wave=Math.round(Math.sin(time*2));
    const x=city==="Rio"?72:107;
    box(x+wave,34,5,1,night?"#88a48b":"#b4c992");
    if(city==="Rio") {
      for(const [x,y] of [[61,36],[93,41],[121,42],[144,43]]) {
        const offset=Math.floor(time*3)%9;
        box(x+offset,y,6,1,night?"#89aba8":"#d2dfc5");
      }
    } else if(season==="lush") box(31+Math.floor(time*3)%18,39,4,1,night?"#9bb2a0":"#c7dabc");
  }
  if(city==="Kyoto" && night) {
    const y=40+Math.floor(time)%2;
    box(66,y,2,2,"#f3d390");box(139,y-3,2,2,"#f3d390");
  }
  const flakes=season==="winter"&&["Berlin","New York","Kyoto"].includes(city);
  if(flakes||blossoms&&city==="Kyoto"||season==="autumn"&&["Berlin","New York","Kyoto"].includes(city)){
    for(let i=0;i<6;i++){
      const x=(i*29+23+Math.floor(time*4))%178;
      const y=12+(i*11+Math.floor(time*5))%34;
      box(x,y,flakes?1:2,1,flakes?"#e4e9db":season==="spring"?"#edbdc8":"#d3aa69");
    }
  }
}
