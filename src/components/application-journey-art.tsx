"use client";

import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import { profilePromptKeys, type ProfilePromptKey } from "@/lib/profile-prompts";
import { profilePromptIcons } from "./profile-prompt-icon";

const LION_SPRITES = "/onboarding/lion-original.png";

// The approved invitation prototype's pixel compositions, using its original lion sprite.
function drawSeat(canvas: HTMLCanvasElement){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 const lion=new Image();
 function renderRoom(tail=0,steam=0,glow=0){
  context.imageSmoothingEnabled=false;
  const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
  const wood="#a28160",woodLight="#ba9b73",woodDark="#7d664c";
  context.clearRect(0,0,canvas.width,canvas.height);
  // A small domestic vignette, not a boxed scene. Warm lamplight, an open sky
  // through a window, and a woven rug ground the furniture without a floor line.
  const lamplight=["#f7ecd3","#f8ebcf","#f9e9cb"][glow];r(4,13,31,20,lamplight);r(8,9,23,28,lamplight);r(12,6,15,34,lamplight);
  r(101,6,36,26,"#b8aa91");r(103,8,32,22,"#6e928c");
  r(105,10,12,9,"#bdceca");r(119,10,14,9,"#bdceca");r(105,21,12,7,"#d1d6b8");r(119,21,14,7,"#c5d5c6");
  r(100,31,38,2,"#b5a485");
  // Rug with softened stepped corners and discreet woven stripes.
  r(24,49,121,2,"#d3b99a");r(20,51,129,24,"#d3b99a");r(24,75,121,2,"#d3b99a");
  r(24,53,121,20,"#e9d8bd");r(25,54,119,1,"#e4cbaa");r(25,71,119,1,"#e4cbaa");
  r(25,56,2,13,"#d2b998");r(142,56,2,13,"#d2b998");
  // Reading lamp, golden shade and simple timber stand.
  r(17,25,2,30,woodDark);r(13,54,10,3,woodDark);r(11,57,14,1,"#b8a78c");
  r(12,16,12,2,"#af864b");r(10,18,16,3,"#d2a15a");r(8,21,20,7,"#e2b875");r(6,28,24,2,"#9f794a");r(12,20,12,7,"#efd6a2");r(9,28,18,1,"#d9b477");
  // Soft floor cushions. Their upper face is broad enough to support the lion.
  function cushion(x: number,y: number,w: number,h: number,top: string,light: string,lower: string,edge: string){
   r(x+4,y+h-1,w-8,2,"#c7ae8f");
   r(x+6,y,w-12,1,edge);r(x+3,y+1,w-6,1,edge);r(x+1,y+2,w-2,2,edge);
   r(x,y+4,w,h-8,edge);r(x+1,y+h-4,w-2,2,edge);r(x+3,y+h-2,w-6,1,edge);r(x+6,y+h-1,w-12,1,edge);
   r(x+6,y+1,w-12,2,light);r(x+3,y+2,w-6,3,top);r(x+1,y+4,w-2,h-8,top);
   r(x+2,y+h-5,w-4,2,lower);r(x+4,y+h-3,w-8,1,lower);r(x+7,y+h-2,w-14,1,lower);
   r(x+5,y+3,w-10,1,light);r(x+Math.floor(w/2)-1,y+Math.floor(h/2)-1,3,1,lower);r(x+Math.floor(w/2),y+Math.floor(h/2)-2,1,3,lower);
  }
  cushion(27,53,40,15,"#c99c87","#e4bb9e","#a97866","#956f60");
  cushion(113,57,34,16,"#88a99e","#bed0bd","#648b82","#527e74");
  // Low tea table, two cups facing one another.
  r(75,53,4,11,woodDark);r(104,53,4,11,woodDark);r(75,62,4,3,wood);r(104,62,4,3,wood);
  r(72,51,39,4,woodDark);r(70,49,43,4,woodLight);r(72,50,39,1,"#d1b28b");
  function cup(x: number){r(x,48,10,1,"#927655");r(x+1,43,7,5,"#f8e9ca");r(x+2,43,5,1,"#ad7f51");r(x+8,44,2,3,"#f8e9ca");context.clearRect(x+8,45,1,1);r(x+3,48,5,1,"#c5ad84");r(x+3,40-steam,1,2,"#b1aa94");r(x+4,38-steam,1,2,"#b1aa94");}
  cup(77);cup(96);
  // Reuse the true standing sprite. Its feet meet the top of the left cushion.
  if(lion.complete&&lion.naturalWidth){
   context.save();context.translate(66,32);context.scale(-1,1);
   // All body and paw pixels are fixed; only the outer tail tuft shifts by one pixel.
   if(tail===0)context.drawImage(lion,0,0,40,26,0,0,40,26);
   else{context.drawImage(lion,0,0,31,26,0,0,31,26);context.drawImage(lion,31,0,9,26,31,tail,9,26);}
   context.restore();
  }
 }
 lion.onload=()=>{
   renderRoom();
   // A brief, restrained greeting, then settle. Never animate with reduced motion.
   if(typeof window!=="undefined"&&window.matchMedia&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    [[450,0,1,0],[900,-1,2,1],[1350,-1,3,2],[1800,0,0,2],[2250,1,1,1],[2700,1,2,1],[3150,0,3,0],[3600,0,0,0]].forEach(([ms,tail,steam,glow])=>window.setTimeout(()=>{if(canvas.isConnected){if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)renderRoom();else renderRoom(tail,steam,glow)}},ms));
   }
 };
 lion.src=LION_SPRITES;
}
function drawMotivationScene(canvas: HTMLCanvasElement){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 const lion=new Image();
 function paint(glow=false){
  context.imageSmoothingEnabled=false;
  const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
  context.clearRect(0,0,canvas.width,canvas.height);
  // A folded neighbourhood map, with a tiny home marked in gold. A journey
  // towards community rather than the activation door or key.
  r(47,54,78,2,"#e3dbcd");
  r(7,53,40,2,"#e3dbcd");
  r(49,12,23,36,"#b5a286");r(72,7,24,36,"#b5a286");r(96,12,25,36,"#b5a286");
  r(51,13,20,33,"#e8dbc1");r(73,9,22,32,"#f0e5cd");r(97,14,22,32,"#dfd2b6");
  r(71,12,2,34,"#c6b397");r(95,10,2,34,"#c6b397");
  // Little green courtyards, paths and blue water on the folded map.
  r(55,18,11,8,"#a4b99e");r(78,31,11,5,"#a4b99e");r(105,17,10,7,"#a4b99e");
  r(54,34,10,5,"#a3bbbc");r(61,32,8,4,"#a3bbbc");r(65,30,7,3,"#a3bbbc");
  r(59,28,8,2,"#b6a58c");r(66,24,2,6,"#b6a58c");r(68,23,12,2,"#b6a58c");
  r(78,23,2,7,"#b6a58c");r(80,28,15,2,"#b6a58c");r(97,27,6,2,"#b6a58c");
  // Home marker: warm mustard roof, cream walls and teal doorway.
  if(glow){r(100,27,17,15,"#ecd096");r(102,25,13,19,"#ecd096")}
  r(105,28,7,2,"#bb8d44");r(103,30,11,2,"#bb8d44");r(101,32,15,2,"#bb8d44");
  r(104,34,9,8,"#f8ead0");r(107,37,3,5,"#648b83");
  r(54,48,17,2,"#d1bf9d");r(73,43,22,2,"#d1bf9d");r(97,48,24,2,"#d1bf9d");
  if(lion.complete&&lion.naturalWidth){context.save();context.translate(47,28);context.scale(-1,1);context.drawImage(lion,0,0,40,26,0,0,40,26);context.restore();}
 }
 lion.onload=()=>{
  paint();
  if(typeof window!=="undefined"&&window.matchMedia&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   ([[600,true],[1100,false],[1550,true],[2100,false]] as const).forEach(([ms,glow])=>window.setTimeout(()=>{if(canvas.isConnected)paint(glow&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)},ms));
  }
 };
 lion.src=LION_SPRITES;
}
function drawRulesScene(canvas: HTMLCanvasElement){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 const lion=new Image();
 function paint(){
  context.imageSmoothingEnabled=false;
  const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
  context.clearRect(0,0,canvas.width,canvas.height);
  // A small familiar home, quiet warm window, and a plant being cared for.
  r(19,59,68,2,"#e3dbcd");r(91,59,35,2,"#e3dbcd");
  r(25,27,56,31,"#ddc9aa");r(27,29,52,29,"#e9d8bd");
  r(23,26,60,3,"#a68062");
  for(let i=0;i<11;i++){r(23+i*2,24-i*2,60-i*4,2,"#ab8669")}
  r(43,4,20,2,"#ab8669");r(46,2,14,2,"#ab8669");
  r(30,34,21,17,"#9f957c");r(32,36,17,13,"#658e8a");r(34,38,5,8,"#f1d29a");r(41,38,6,8,"#f3d9aa");r(29,51,23,2,"#b19e80");
  // Closed front door, distinct from the approved activation animation.
  r(57,32,17,26,"#628a83");r(59,34,13,24,"#a5bbb0");r(60,35,11,1,"#d4d7bf");r(69,45,2,2,"#8d6a41");
  r(55,58,21,2,"#bca98c");
  // Terracotta plant pot and two fresh leaves by the entrance.
  r(78,52,10,2,"#a77b5d");r(79,54,8,6,"#bf8e6e");r(80,55,6,4,"#d0a383");
  r(82,44,2,9,"#648b72");r(78,44,4,3,"#9bb28c");r(84,40,5,4,"#86a78a");r(84,48,4,2,"#9bb28c");
  // Original mascot facing the home, keeping the picture friendly and familiar.
  if(lion.complete&&lion.naturalWidth)context.drawImage(lion,0,0,40,26,90,35,40,26);
 }
 lion.onload=paint;lion.src=LION_SPRITES;
}
function drawLittleThings(canvas: HTMLCanvasElement){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 context.imageSmoothingEnabled=false;
 const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
 context.clearRect(0,0,canvas.width,canvas.height);
 // A tiny domestic still life: books, a cup, a framed heart and a plant.
 r(11,38,95,2,"#e3dbcd");r(13,36,92,3,"#a28160");r(15,35,88,2,"#c0a27d");
 r(18,30,22,5,"#648b83");r(19,31,20,2,"#9ab9ac");r(20,25,24,5,"#c69777");r(22,26,20,2,"#efdbb5");r(17,21,23,4,"#9c7d60");r(19,22,19,2,"#d4b590");
 r(47,11,24,17,"#ab8b6b");r(49,13,20,13,"#f1e4c9");
 r(53,16,5,4,"#c99c87");r(61,16,5,4,"#c99c87");r(54,19,11,2,"#c99c87");r(56,21,7,2,"#c99c87");r(58,23,3,1,"#c99c87");
 r(53,34,14,1,"#a28160");r(55,28,10,6,"#d9b477");r(56,28,8,2,"#f1d29a");r(65,29,3,4,"#d9b477");r(66,30,1,2,"#faf6ef");
 r(59,25,1,2,"#b5aa90");r(60,22,1,2,"#b5aa90");
 r(85,28,13,2,"#a77b5d");r(86,30,11,5,"#c99c87");r(87,31,9,3,"#d9b29a");
 r(91,13,2,16,"#658e77");r(85,17,6,3,"#8da98d");r(93,13,7,4,"#86a78a");r(86,23,5,3,"#a7b895");r(93,21,6,3,"#6b9178");
}
function drawQuestionScene(canvas: HTMLCanvasElement, index: number){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 const lion=new Image(),symbol=new Image();
 function paint(){
  context.imageSmoothingEnabled=false;
  const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
  context.clearRect(0,0,canvas.width,canvas.height);
  r(9,43,33,2,"#e3dbcd");
  // A thought bubble containing the selected question's own playful icon.
  r(52,1,44,2,"#c4b89f");r(49,3,50,37,"#c4b89f");r(52,40,44,2,"#c4b89f");
  r(53,3,42,37,"#f3ead9");r(51,5,46,33,"#f3ead9");
  r(46,37,5,5,"#c4b89f");r(47,38,3,3,"#f3ead9");r(41,42,3,3,"#c4b89f");
  if(symbol.complete&&symbol.naturalWidth)context.drawImage(symbol,0,0,16,16,58,5,32,32);
  if(lion.complete&&lion.naturalWidth){context.save();context.translate(45,18);context.scale(-1,1);context.drawImage(lion,0,0,40,26,0,0,40,26);context.restore();}
 }
 const paintWhenReady = () => {
  if (lion.naturalWidth && symbol.naturalWidth) paint();
 };
 lion.onload = paintWhenReady;
 symbol.onload = paintWhenReady;
 lion.src = LION_SPRITES;
 symbol.src = profilePromptIcons[profilePromptKeys[index] ?? "perfectSunday"];
}
function drawContactScene(canvas: HTMLCanvasElement){
 const target = canvas.getContext("2d");
 if (!target) return;
 const context = target;
 const lion=new Image();
 function paint(){
  context.imageSmoothingEnabled=false;
  const r=(x: number,y: number,w: number,h: number,c: string)=>{context.fillStyle=c;context.fillRect(x,y,w,h)};
  context.clearRect(0,0,canvas.width,canvas.height);
  // A small open contact book, with two equally welcoming ways to connect.
  r(10,42,71,2,"#e3dbcd");r(90,42,33,2,"#e3dbcd");
  r(9,8,36,33,"#416f68");r(45,8,35,33,"#416f68");r(11,6,32,33,"#78998e");r(47,6,31,33,"#78998e");
  r(12,5,29,32,"#e2d4b8");r(47,5,29,32,"#e2d4b8");
  r(14,3,27,32,"#f2e7d0");r(41,5,4,32,"#d1c09f");
  r(47,5,4,32,"#d1c09f");r(51,3,24,32,"#f6ead3");
  r(44,8,2,31,"#967b5f");
  // An envelope on the left page.
  r(18,11,19,13,"#628a83");r(20,13,15,9,"#f7e6bd");
  r(20,13,2,2,"#b58e67");r(22,15,2,2,"#b58e67");r(24,17,2,2,"#b58e67");r(26,19,3,2,"#b58e67");r(29,17,2,2,"#b58e67");r(31,15,2,2,"#b58e67");r(33,13,2,2,"#b58e67");
  r(19,28,17,1,"#bcb194");r(19,31,12,1,"#bcb194");
  // An informal, illustrated portrait and name lines on the right page.
  r(54,9,16,16,"#a6bcb0");r(56,11,12,12,"#d7e1cf");
  r(60,12,5,5,"#ac835d");r(59,12,6,2,"#996b50");r(58,18,9,5,"#668d84");r(60,17,5,1,"#d3a27e");
  r(54,28,16,1,"#bcb194");r(54,31,11,1,"#bcb194");
  // Golden ribbon bookmark.
  r(44,32,4,12,"#d3a153");r(44,43,1,1,"#d3a153");r(47,43,1,1,"#d3a153");
  if(lion.complete&&lion.naturalWidth)context.drawImage(lion,0,0,40,26,88,17,40,26);
 }
 lion.onload=paint;lion.src=LION_SPRITES;
}

function drawAboutYou(canvas: HTMLCanvasElement) {
  const target = canvas.getContext("2d");
  if (!target) return;
  const context = target;
  const lion = new Image();
  const pixel = (x: number, y: number, width: number, height: number, colour: string) => {
    context.fillStyle = colour;
    context.fillRect(x, y, width, height);
  };

  function paint(tailLift = 0) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    // A picture above a low shelf, with a favourite book and a houseplant.
    pixel(14, 11, 24, 21, "#9c7d60");
    pixel(16, 13, 20, 17, "#f1e4c9");
    pixel(19, 16, 14, 10, "#9ab9ac");
    pixel(20, 22, 12, 4, "#648b83");
    pixel(28, 17, 3, 3, "#e4bb9e");
    pixel(12, 36, 44, 3, "#ab8b6b");
    pixel(18, 30, 20, 6, "#658e77");
    pixel(20, 31, 16, 3, "#ead9b5");
    pixel(45, 28, 9, 8, "#c69777");
    pixel(44, 27, 11, 2, "#a77b5c");
    pixel(49, 18, 2, 9, "#658e77");
    pixel(44, 20, 5, 3, "#8da98d");
    pixel(51, 17, 5, 4, "#86a78a");
    pixel(60, 41, 46, 2, "#e3dbcd");
    context.drawImage(lion, 0, 0, 31, 26, 63, 15, 31, 26);
    context.drawImage(lion, 31, 0, 9, 26, 94, 15 - tailLift, 9, 26);
  }

  lion.onload = () => {
    if (!canvas.isConnected) return;
    paint();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;
    for (const [delay, lift] of [[450, 1], [650, 0]]) {
      window.setTimeout(() => {
        if (canvas.isConnected) paint(reducedMotion.matches ? 0 : lift);
      }, delay);
    }
  };
  lion.src = LION_SPRITES;
}

const scenes = {
  aboutYou: { width: 116, height: 48, draw: drawAboutYou },
  seat: { width: 160, height: 82, draw: drawSeat },
  motivation: { width: 136, height: 60, draw: drawMotivationScene },
  littleThings: { width: 116, height: 44, draw: drawLittleThings },
  question: { width: 110, height: 49, draw: drawQuestionScene },
  contact: { width: 136, height: 48, draw: drawContactScene },
  rules: { width: 148, height: 66, draw: drawRulesScene },
};

export function ApplicationJourneyArt({ scene, prompt }: {
  scene: keyof typeof scenes;
  prompt?: ProfilePromptKey;
}) {
  preload(LION_SPRITES, { as: "image" });
  if (prompt) preload(profilePromptIcons[prompt], { as: "image" });
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height, draw } = scenes[scene];
  useEffect(() => {
    if (ref.current) draw(ref.current, prompt ? profilePromptKeys.indexOf(prompt) : 0);
  }, [draw, prompt]);
  return <canvas key={scene} ref={ref} width={width} height={height} aria-hidden="true"
    className="mx-auto block h-auto w-full max-w-[19rem] [image-rendering:pixelated]" />;
}
