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
  Bali: ["Balinese compound: low masonry enclosure, tiled pavilion and split-gate entry into the forecourt.", [[186,71,29,24,"parapet","courtyard","#aa8b72"],[218,72,48,29,"hip","veranda","#b89c7c"]]],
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

export function paintResidentialArchitecture(box: PixelBox, city: string, light: PostcardLight, season: PostcardSeason) {
  const reference = residentialArchitecture[city];
  if (reference) for (const house of reference[1]) drawHouse(box,house,light==="night",season);
}

/** Same building groups on an empty plate for the landmark-free comparison. */
export function paintResidentialStudy(box: PixelBox, city: string, light: PostcardLight, season: PostcardSeason) {
  const night = light==="night";
  box(0,0,270,90,night?"#405e70":"#bdcec4");
  box(0,70,270,20,night?"#778b86":"#c7b99f");
  paintResidentialArchitecture(box,city,light,season);
}
