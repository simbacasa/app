import type { PixelBox } from "./city-cultural-art";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

type Roof = "cornice" | "gable" | "step" | "neck" | "bell" | "mansard" | "hip" | "eave" | "parapet";
type Front = "stucco" | "bay" | "brick" | "iron" | "tile" | "shutter" | "timber" | "lattice" | "veranda" | "stoop" | "arcade" | "courtyard" | "stilt" | "cladding";
type House = readonly [x: number, base: number, width: number, height: number, roof: Roof, face: Front, wall: string];
type Reference = readonly [note: string, houses: readonly House[]];

/** Native-grid architectural groups. The ground line belongs to the existing composition. */
export const residentialArchitecture: Record<string, Reference> = {
  Berlin: ["Charlottenburg Altbau: projecting bay, stucco cornices and stacked iron balconies.", [[0,67,28,34,"cornice","bay","#bd9e87"],[29,67,32,41,"cornice","iron","#ceb79a"],[233,67,36,29,"cornice","stucco","#b98e80"]]],
  Hamburg: ["Eppendorf: narrow Gründerzeit fronts, high bay windows and ornamental cornices.", [[13,67,30,34,"cornice","bay","#b78572"],[46,67,23,41,"cornice","stucco","#cbb69b"]]],
  Munich: ["Haidhausen: compact Herbergshäuser and deep pitched roofs alongside taller stucco neighbours.", [[12,65,21,21,"gable","shutter","#c6ad90"],[34,65,21,24,"gable","stucco","#aaa47e"],[59,65,24,34,"cornice","stucco","#c9ad8f"]]],
  Paris: ["Haussmann apartment fronts: pale stone, continuous iron balconies and recessed mansard dormers.", [[12,72,37,43,"mansard","iron","#d6bc9e"],[51,72,26,38,"mansard","iron","#bfaf95"]]],
  London: ["Victorian terraces: stock brick, canted bays and recessed doors on a shared party-wall roofline.", [[15,68,31,34,"gable","bay","#b8806d"],[47,68,29,33,"gable","brick","#ad7c70"]]],
  Amsterdam: ["Canal ring merchant houses: stepped, neck and bell gables above slender vertical sash windows.", [[1,52,21,26,"step","brick","#bb957c"],[25,52,23,31,"neck","brick","#a97365"],[52,52,22,36,"bell","brick","#82a09a"],[79,52,22,27,"step","brick","#c6a37e"],[106,52,19,23,"neck","brick","#a77e71"],[238,52,25,30,"bell","brick","#c8a980"]]],
  Copenhagen: ["Nyhavn: narrow plastered quayside houses, simple steep gables and dark window frames.", [[12,68,24,32,"gable","shutter","#c58472"],[37,68,22,38,"gable","stucco","#ceac75"],[60,68,23,32,"gable","stucco","#87a59e"]]],
  Lisbon: ["Alfama and Graça: tile-clad façades with narrow balconies, terracotta eaves and a stepped street wall.", [[0,73,28,28,"eave","tile","#8fadb4"],[29,69,26,33,"eave","tile","#d1b782"]]],
  Barcelona: ["Eixample: dressed stone bands, long ornamental balconies and a chamfered corner frontage.", [[7,72,39,43,"cornice","iron","#c6aa87"],[47,72,28,35,"parapet","stucco","#b99b87"]]],
  Rome: ["Trastevere: ochre render, paired timber shutters, low iron balconies and terracotta eaves.", [[0,71,29,37,"eave","shutter","#c49173"],[30,71,31,29,"eave","iron","#d5b688"],[220,71,26,34,"eave","shutter","#c48670"],[247,71,23,42,"eave","shutter","#cca985"]]],
  Istanbul: ["Balat: close-set street houses with projecting enclosed timber bays and coloured joinery.", [[10,67,25,35,"hip","timber","#af8c7d"],[37,67,23,41,"hip","bay","#be9a78"]]],
  Tokyo: ["Yanaka: low shitamachi timber-fronted houses, shallow tiled eaves and a latticed entrance.", [[4,68,42,26,"eave","lattice","#a98267"],[47,68,28,22,"eave","timber","#b8a285"]]],
  "Los Angeles": ["Craftsman bungalow: broad low roof, deep porch and tapered supports over a low masonry base.", [[10,67,52,21,"gable","veranda","#bd9f79"],[65,67,31,19,"hip","veranda","#a7a78a"]]],
  Bangkok: ["Khlong Bang Luang: narrow timber houses lifted above the khlong, with shaded verandas.", [[7,70,43,29,"gable","stilt","#b79a75"],[53,70,29,25,"gable","timber","#98a68a"]]],
  Bali: ["Balinese compound: low masonry enclosure, tiled pavilion and roofed angkul-angkul and a raised open bale beside the natah.", [[186,71,29,24,"parapet","courtyard","#aa8b72"],[218,72,48,29,"hip","veranda","#b89c7c"]]],
  "New York": ["Brooklyn brownstone: repeated high stoops, tall parlor windows and flat bracketed cornices.", [[9,72,29,40,"cornice","stoop","#ad7d68"],[40,72,29,40,"cornice","stoop","#b98a73"]]],
  "Mexico City": ["Roma Norte: Porfirian stone framing, projecting iron balconies and a high arched entry.", [[8,68,47,38,"cornice","iron","#a6a18a"],[57,68,24,32,"parapet","arcade","#c6a285"]]],
  Rio: ["Santa Teresa: eclectic hillside façades, terracotta eaves and tall shutters with small iron balconies.", [[6,63,38,27,"hip","shutter","#c5a17e"],[46,65,23,28,"cornice","iron","#a7a28a"]]],
  "Buenos Aires": ["San Telmo casa chorizo: low street frontage, high door and windows, and parapet above the long house.", [[7,70,52,28,"parapet","shutter","#bda48a"],[60,70,24,33,"cornice","arcade","#aca591"]]],
  "Cape Town": ["Bo-Kaap: colourful plaster terraces, low parapets, street-level stoops and short window lintels.", [[4,69,26,19,"parapet","stoop","#8faea0"],[35,69,26,23,"parapet","stoop","#c88f91"],[63,69,28,27,"parapet","stoop","#ccae7e"],[93,69,25,22,"parapet","stoop","#8eaaa0"],[121,69,23,17,"parapet","stucco","#bd8e82"]]],
  Kyoto: ["Machiya: broad tiled overhangs, narrow timber lattice and low second-storey windows.", [[1,71,34,22,"eave","lattice","#aa8b74"],[35,71,49,26,"eave","lattice","#a6836c"],[214,71,52,24,"eave","lattice","#ae9278"]]],
  Naples: ["Quartieri Spagnoli: tall closely spaced dwellings, deep street shadows and paired iron balconies.", [[3,68,29,43,"cornice","iron","#bd9277"],[34,70,32,38,"eave","shutter","#c6ab86"]]],
  "Reykjavík": ["Old Reykjavík: corrugated-iron siding, narrow high gables and contrasting window trim.", [[4,69,26,27,"gable","cladding","#8ea7ab"],[35,69,24,32,"gable","cladding","#be9181"]]],
  Marrakech: ["Medina riad street: earthen enclosure, sparse street-facing openings and recessed arched entry.", [[6,68,44,31,"parapet","courtyard","#bd9071"],[52,68,28,24,"parapet","courtyard","#c49d7d"]]],
  Seoul: ["Bukchon hanok: low plaster-and-stone wall below dark, upturned timber roof eaves.", [[8,70,47,25,"eave","courtyard","#b5a48c"],[57,70,30,22,"eave","lattice","#a18d7b"]]],
  Singapore: ["Conserved shophouses: narrow plaster fronts, shuttered upper floor and continuous five-foot way.", [[6,69,26,33,"parapet","arcade","#c6a17f"],[34,69,27,37,"cornice","arcade","#91a8a0"]]],
  Sydney: ["Paddington: two-storey terrace houses with paired balconies and cast-iron lacework.", [[7,68,30,30,"parapet","iron","#c8b197"],[38,68,30,31,"parapet","iron","#bda594"]]],
  Vancouver: ["Vancouver Special: broad rectangular two-storey form, upper balcony and shallow road-facing gable.", [[8,68,49,28,"gable","veranda","#aaa389"],[60,68,28,21,"gable","cladding","#93a59d"]]],
  Honolulu: ["Plantation cottage: hipped roof, light timber walls, shaded porch and a raised floor.", [[10,68,48,22,"hip","stilt","#c3ae93"],[62,68,21,17,"hip","cladding","#aeb399"]]],
  Lima: ["Barranco casonas: broad republican frontage, arched wooden openings and a projecting balcony.", [[5,67,45,33,"cornice","arcade","#c6a084"],[51,67,29,29,"parapet","iron","#a6aba0"]]],
  Santiago: ["Barrio Yungay cité frontage: modest masonry row, aligned doors and a narrow shared entrance.", [[8,71,29,27,"parapet","stucco","#bd977d"],[38,71,32,27,"cornice","arcade","#a2a292"]]],
  Dakar: ["Gorée waterfront houses near Dakar: ochre plaster, contrasting timber shutters and masonry openings.", [[9,69,41,30,"hip","shutter","#bd8d72"],[52,69,27,24,"parapet","shutter","#c6ab88"]]],
  Nairobi: ["Kaloleni estate: low housing groups, deep roof edges, shaded porches and planted setbacks.", [[5,69,43,22,"hip","veranda","#b4a18b"],[51,69,28,23,"hip","veranda","#a5aa90"]]],
  Mumbai: ["Khotachiwadi timber houses: upper wooden verandas, articulated gables and recessed entries.", [[7,69,34,37,"gable","veranda","#ae9379"],[43,69,30,31,"hip","timber","#a5a290"]]],
  Auckland: ["Ponsonby timber villas: asymmetrical gabled bay, verandah and painted weatherboards.", [[8,68,40,26,"gable","bay","#b9aa91"],[50,68,27,23,"hip","cladding","#9aada2"]]],
};

function stepRoof(box: PixelBox, roof: Roof, x: number, top: number, w: number, colour: string, cap: string) {
  if (roof === "cornice" || roof === "parapet") {
    box(x - 1, top - 2, w + 2, 2, cap);
    if (roof === "cornice") box(x + 2, top - 4, w - 4, 2, colour);
    return;
  }
  const silhouette = { gable: [.07,.15,.23,.31,.39,.45], step: [.06,.06,.19,.19,.32,.32],
    bell: [.03,.12,.17,.18,.27,.39], neck: [.02,.13,.29,.29,.29,.29],
    mansard: [.04,.08,.12,.16,.2,.2], hip: [.04,.09,.16,.25,.32,.35], eave: [0,.03,.12,.16,.19,.22] }[roof];
  for (const [r,fraction] of silhouette.entries()) {
    const inset = Math.round(w*fraction);
    box(x+inset,top-r-1,w-2*inset,1,r===0?cap:colour);
  }
  if (roof === "mansard") for (let col=x+7;col<x+w-6;col+=11) box(col,top-5,3,4,cap);
}

function drawHouse(box: PixelBox, [x, base, w, h, roof, face, wall]: House, night: boolean, season: PostcardSeason) {
  const y=base-h, ink=night?"#415a5f":"#62776f", cap=night?"#a79c8b":"#d4c2a3";
  const fill=night ? "#8f8580" : wall, light="#dfb878";
  box(x,y,w,h,fill);
  stepRoof(box,roof,x,y,w,night?"#5e7375":"#9d8272",cap);
  if (season==="winter" && h>25 && ["step","mansard","neck"].includes(roof)) box(x+Math.round(w*.28),y-6,Math.round(w*.42),1,night?"#b8c5c6":"#e6e5d7");
  box(x+w-1,y,1,h,ink);
  if (face==="brick"||face==="cladding"||face==="timber"||face==="tile") {
    for(let row=y+4;row<base-4;row+=face==="tile"?3:4) {
      box(x+1,row,w-2,1,night?"#807978":face==="tile"?"#a4b9b8":cap);
      if(face==="tile") for(let col=x+3;col<x+w-3;col+=5)box(col,row-1,1,2,"#7f9eaa");
    }
  }
  if(face==="bay") {
    box(x+4,y+3,11,h-6,cap);
    box(x+3,y+5,1,h-8,ink);
    box(x+15,y+5,1,h-8,ink);
  }
  if(face==="courtyard") {
    const door=x+w-11;
    box(door,base-11,6,11,ink); box(door+1,base-13,4,2,ink); box(door+2,base-9,3,9,night?"#8b7967":"#9a7261");
    return;
  }
  const tall=face==="brick"||face==="stoop"||face==="shutter";
  const rows=h>29?3:2;
  for(let r=0;r<rows;r++){
    const row=y+5+r*(tall?9:8);
    if(row>base-8)break;
    for(let col=x+5;col<x+w-5;col+=face==="lattice"?6:9) {
      const wh=tall?6:5;
      box(col,row,4,wh,night && (col+row)%3 ? light : ink);
      box(col+2,row,1,wh,night?"#837d76":cap);
      if(face==="shutter") {box(col-2,row,2,wh,"#789087");box(col+4,row,2,wh,"#789087");}
      if(face==="iron"&&r<2) {box(col-2,row+wh,8,2,ink);box(col-1,row+wh,1,1,cap);box(col+3,row+wh,1,1,cap);}
      if(face==="stucco"||face==="bay") {box(col-1,row-1,6,1,cap);box(col-1,row+wh,6,1,cap);}
    }
  }
  if(face==="veranda"||face==="stilt"||face==="arcade") {
    const height=face==="stilt"?7:5;
    box(x+1,base-height-1,w-2,2,cap);
    for(let col=x+3;col<x+w-2;col+=9) {
      box(col,base-height,2,height,ink);
      if(face==="arcade")box(col+2,base-height,3,1,ink);
    }
  } else {
    box(x+w-8,base-7,4,7,ink);
    if(face==="stoop")for(let i=0;i<3;i++)box(x+w-11-i,base-3+i,8+i,1,cap);
  }
}

type Shape = readonly [x: number, y: number, width: number, height: number, tone: number];
type Structure = readonly [x: number, base: number, colours: readonly string[], shapes: readonly Shape[]];

// Each group describes a street elevation at native scale. Tone 0 is the main
// material, 1 its shaded plane, 2 the trim, 3 the joinery and 4 the glazing.
const streetElevations: Record<string, readonly Structure[]> = {
  Berlin: [
    [0,67,["#bd9e87","#967f74","#d8c0a0","#62766d","#75938f"],[
      [0,-35,31,35,0],[0,-39,27,4,1],[0,-40,32,2,2],[0,-6,32,1,2],
      [5,-33,14,30,1],[7,-35,10,26,2],[8,-30,3,6,4],[12,-30,4,6,3],
      [8,-21,3,6,3],[12,-21,4,6,4],[8,-12,8,7,3],[5,-24,14,1,2],[5,-15,14,1,2],
      [23,-31,5,7,3],[23,-21,5,7,4],[22,-9,7,9,3],[23,-11,5,2,2]]],
    [31,67,["#cab396","#aa8d78","#dfccab","#64766d","#7c9993"],[
      [0,-42,33,42,0],[0,-44,34,2,2],[6,-47,22,3,1],[10,-49,14,2,1],
      [3,-39,4,7,3],[15,-39,4,7,4],[25,-39,4,7,3],[0,-31,33,1,2],
      [4,-28,6,7,3],[13,-28,7,7,4],[25,-28,5,7,3],[2,-22,20,3,1],
      [2,-23,20,1,3],[4,-17,6,7,4],[13,-17,7,7,3],[25,-17,5,7,4],
      [2,-11,20,3,1],[2,-12,20,1,3],[25,-9,6,9,3]]],
  ],
  Kyoto: [
    [0,71,["#ab8b72","#775f56","#cfb58b","#566662","#82998d"],[
      [2,-24,35,24,0],[0,-25,40,2,3],[2,-27,34,2,1],[7,-30,24,3,3],[12,-32,15,2,3],
      [8,-22,12,6,1],[10,-21,1,4,2],[13,-21,1,4,2],[16,-21,1,4,2],
      [0,-15,39,2,3],[4,-17,33,2,1],[4,-13,29,12,1],
      [7,-12,2,11,2],[12,-12,2,11,2],[17,-12,2,11,2],[23,-12,2,11,2],[30,-12,4,12,3],
      [34,-13,2,4,4],[2,-2,31,2,3]]],
    [43,71,["#b19b7c","#856957","#d0b38b","#556865","#82998d"],[
      [2,-19,36,19,0],[0,-20,42,2,3],[4,-22,34,2,1],[9,-25,25,3,3],[14,-28,15,3,3],
      [4,-15,29,3,1],[4,-11,14,10,1],[7,-10,2,9,2],[12,-10,2,9,2],[22,-11,10,11,3],[24,-9,7,6,4]]],
  ],
  Bali: [
    [181,72,["#b19578","#806a59","#c8ab84","#5e7065","#889c78"],[
      [26,-16,48,3,1],[29,-13,42,12,2],[27,-3,46,3,1],
      [30,-16,2,13,1],[43,-16,2,13,1],[57,-16,2,13,1],[68,-16,2,13,1],
      [24,-18,53,2,3],[28,-20,45,2,1],[33,-23,35,3,1],[36,-26,29,3,1],[41,-29,19,3,1],[45,-31,12,2,3],
      [0,-8,17,8,0],[18,-8,7,8,0],[0,-9,16,1,2],[15,-16,3,16,1],[23,-16,3,16,1],
      [13,-17,15,2,3],[15,-19,11,2,1],[17,-21,7,2,1],[18,-2,5,2,2],[31,-11,9,2,4]]],
  ],
  "Cape Town": [
    [5,69,["#91b3a5","#689082","#d8c8a9","#5d756f","#79958b"],[
      [0,-17,27,17,0],[0,-19,28,2,2],[7,-22,15,3,0],[3,-12,6,8,3],[4,-11,4,5,4],
      [17,-12,6,12,3],[14,-3,12,1,2],[13,-2,14,2,1]]],
    [32,68,["#c89590","#a57777","#dfbda5","#5d756f","#839e93"],[
      [0,-24,25,24,0],[0,-25,26,1,2],[0,-26,12,1,1],[0,-14,25,1,2],
      [5,-21,5,5,4],[15,-21,5,5,3],[4,-11,7,11,3],[15,-10,6,7,4],[1,-3,12,2,2]]],
    [59,67,["#cbac79","#9a8d69","#ddcaa2","#677b70","#8aa399"],[
      [0,-20,29,20,0],[0,-22,28,2,2],[1,-24,26,2,1],[4,-26,20,2,1],
      [3,-13,7,8,4],[13,-13,6,8,3],[21,-14,5,14,3],[18,-3,10,1,2],[17,-2,12,2,1]]],
    [90,66,["#879eaa","#71848a","#d7c1af","#5d7570","#91a8a0"],[
      [0,-19,29,19,0],[0,-21,29,2,2],[4,-13,7,13,3],[14,-12,8,8,3],
      [15,-11,6,5,4],[1,-3,12,2,2]]],
  ],
  "Los Angeles": [
    [10,67,["#bca684","#987c64","#d7bb93","#63796d","#829d91"],[
      [5,-17,49,17,0],[0,-18,59,2,3],[3,-20,54,2,1],[8,-22,43,2,1],
      [13,-24,33,2,1],[19,-26,21,2,1],[22,-28,15,2,1],[52,-28,3,15,1],
      [7,-13,35,13,1],[7,-15,37,2,2],[9,-11,3,9,2],[8,-3,6,3,0],[38,-11,3,9,2],[37,-3,6,3,0],
      [16,-11,10,6,4],[20,-11,1,6,3],[29,-10,6,10,3],[47,-13,5,7,4],[25,-2,13,2,2]]],
    [72,67,["#b4aa8d","#958575","#d6c6a9","#63796d","#829d91"],[
      [1,-17,31,17,0],[0,-19,33,2,1],[3,-21,28,2,1],[9,-23,17,2,1],
      [20,-15,10,15,1],[21,-12,7,12,3],[22,-14,5,2,3],[5,-12,10,7,4],[5,-9,10,1,2]]],
  ],
  "Reykjavík": [
    [4,69,["#8ba4a7","#647c83","#dbd1b9","#5e746e","#91aaa4"],[
      [2,-23,26,23,0],[0,-24,30,1,1],[3,-27,25,3,0],[5,-30,20,3,0],
      [8,-33,14,3,0],[10,-36,10,3,0],[13,-39,4,3,1],[24,-36,3,13,1],
      [11,-29,8,7,2],[12,-28,6,5,3],[5,-16,7,8,2],[6,-15,5,6,4],
      [18,-16,7,8,2],[19,-15,5,6,4],[13,-8,6,8,3],[0,-2,27,2,1]]],
    [37,69,["#bd9183","#856c69","#e0cabb","#5e746e","#91aaa4"],[
      [0,-29,32,29,0],[0,-30,34,1,1],[2,-33,30,3,1],[6,-36,23,3,1],[9,-39,16,3,1],
      [11,-41,12,2,1],[13,-42,8,1,1],[5,-23,7,8,2],[6,-22,5,6,4],
      [19,-23,7,8,2],[20,-22,5,6,3],[5,-11,7,8,2],[6,-10,5,6,3],[21,-11,6,11,3]]],
  ],
};

const berlinCornerHouse: Structure = [63, 67, ["#bba38d", "#927d73", "#d8c2a5", "#60746d", "#83a098"], [
  [0,-32,29,32,0],[24,-30,5,30,1],[0,-34,29,2,2],[4,-37,21,3,1],[9,-40,12,3,1],
  [10,-39,3,2,4],[17,-39,3,2,4],[5,-28,14,22,1],[7,-30,9,23,2],
  [8,-27,3,5,4],[12,-27,3,5,3],[8,-19,7,5,4],[5,-21,14,1,2],[5,-12,14,1,2],
  [20,-26,4,5,4],[20,-17,4,6,3],[19,-13,7,2,1],[18,-14,8,1,3],
  [20,-8,6,8,3],[21,-10,4,2,2],[18,-1,9,1,1],
]];

function paintStreetElevation(box: PixelBox, [x, base, colours, shapes]: Structure, night: boolean, snow: boolean) {
  const tones = night
    ? colours.map((colour, i) => i === 4 ? "#d9b178" : i === 3 ? "#516669" :
      "#" + colour.slice(1).match(/../g)!.map((part, channel) =>
        Math.round(parseInt(part, 16) * .72 + [0, 10, 16][channel]).toString(16).padStart(2, "0")).join(""))
    : colours;
  for (const [left, top, width, height, tone] of shapes) {
    box(x + left, base + top, width, height, tones[tone]);
  }
  if (snow) {
    const roof = shapes.reduce((highest, piece) => piece[1] < highest[1] ? piece : highest);
    const [left, top, width] = roof;
    box(x + left, base + top - 1, Math.max(2, Math.floor(width * .65)), 1, night ? "#a5b9c0" : "#e4e6df");
  }
}

export function paintResidentialArchitecture(box: PixelBox, city: string, light: PostcardLight, season: PostcardSeason, previous = false, polish = true, finishing = true) {
  const reference = residentialArchitecture[city];
  const streets = streetElevations[city];
  if (streets && !previous) {
    const snow = season === "winter" && ["Berlin", "Kyoto", "Reykjavík"].includes(city);
    for (const street of streets) paintStreetElevation(box, street, light === "night", snow);
    if (city === "Berlin" && polish) {
      // Return planes of the projecting bay, balcony undersides and the recessed portal.
      const night = light === "night";
      const shadow = night ? "#635f5d" : "#a78976";
      const trim = night ? "#a99c83" : "#e0c8a9";
      box(14, 33, 2, 24, shadow);
      box(5, 40, 13, 1, trim);
      box(5, 49, 13, 1, trim);
      box(34, 47, 21, 1, shadow);
      box(34, 58, 21, 1, shadow);
      box(56, 59, 2, 8, shadow);
      box(57, 57, 6, 1, trim);
      box(54, 66, 10, 1, shadow);
      if (season === "summer") {
        box(46, 40, 2, 5, night ? "#677e72" : "#5c7970");
        box(39, 43, 4, 2, night ? "#6c8779" : "#80a475");
        box(49, 53, 3, 2, night ? "#6c8779" : "#73936f");
      }
    }
    if (city === "Berlin" && finishing) paintStreetElevation(box, berlinCornerHouse, light === "night", snow);
    // Retain the far-side house groups that frame these compositions.
    if (city === "Berlin" || city === "Kyoto") drawHouse(box, reference[1][2], light === "night", season);
    return;
  }
  if (reference) for (const house of reference[1]) drawHouse(box,house,light==="night",season);
}

/** Same building groups on an empty plate for the landmark-free comparison. */
export function paintResidentialStudy(box: PixelBox, city: string, light: PostcardLight, season: PostcardSeason) {
  const night = light==="night";
  box(0,0,270,90,night?"#405e70":"#bdcec4");
  box(0,70,270,20,night?"#778b86":"#c7b99f");
  paintResidentialArchitecture(box,city,light,season);
}
