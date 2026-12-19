import { paintLocalMoments } from "@/components/noticeglobe/city-life";
import { representativePostcardSeason } from "@/components/noticeglobe/review-seasons";
import { hasDedicatedComposition, paintDedicatedMotion } from "@/components/noticeglobe/place-compositions";
import { drawNativePostcardMotion, lionSize, nativePixel, postcardComposition, postcardHeight, postcardWidth } from "@/components/noticeglobe/postcard-grid";
import { drawReferenceMotion, isReferenceScene, referencePathHeight } from "@/components/noticeglobe/reference-scenes";
import { drawNeighbourhoodMotion } from "@/components/noticeglobe/neighbourhood-details";
import { publicFeaturedDestinations, featuredDestinations } from "@/lib/noticeglobe-featured";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { drawPostcardArtwork } from "@/components/noticeglobe/city-artwork";
import { drawCityMovement } from "@/components/noticeglobe/city-cultural-art";
import { drawFeaturedAmbience, postcardBloom, postcardPathHeight } from "@/components/noticeglobe/featured-art";
import { drawSeasonalMovement, localScenery, regionalScenery } from "@/components/noticeglobe/postcard-world";

type Rect = [number, number, number, number, string];
const sections = ["Day and night", "Spring", "Summer", "Autumn", "Winter"] as const;
const regions: Record<string, number> = {
  DE:0, FR:0, GB:0, NL:0, DK:0, PT:0, ES:0, AT:0, IT:0, IS:0,
  TR:1, JP:1, TH:1, ID:1, KR:1, SG:1, IN:1,
  MA:2, ZA:2, SN:2, KE:2,
  US:3, MX:3, CA:3, BR:4, AR:4, PE:4, CL:4, AU:5, NZ:5,
};
const countries = new Intl.DisplayNames(["en"], { type:"region" });
const monthName = new Intl.DateTimeFormat("en", {month:"long", timeZone:"UTC"});
const today = new Date();
const ordered = [...publicFeaturedDestinations].sort(([nameA,a],[nameB,b]) => regions[a] - regions[b] || nameA.localeCompare(nameB,"en"));
const scenes = ordered.map(([name,country,lat,lng]) => {
  const city = cityArtwork(name,country,lat,lng);
  const world = localScenery[city.art] ?? regionalScenery(country,lat);
  const periods = sections.map((title,i) => {
    const { month, season } = representativePostcardSeason(name,country,lat,lng,i,today);
    const bloom=postcardBloom(city.art,month,i === 0 ? undefined : season);
    const label=season==="lush" ? (world.climate==="desert"?"Cool-season greenery":"Lush palette") : season==="dry" ? (name==="Lima"?"Dry coastal palette":"Dry palette") : season[0].toUpperCase()+season.slice(1);
    const frames = (["day","night"] as const).map(light => {
      const rectangles: Rect[]=[];
      const native=(x:number,y:number,w:number,h:number,color:string)=>rectangles.push([x,y,w,h,color]);
      const pixel=postcardComposition(native);
      drawPostcardArtwork(native,city.art,light,city.landmark,city.seed,world,season,bloom);
      const elapsed = 1575;
      const reference = city.landmark && isReferenceScene(city.art) ? city.art : undefined;
      const dedicated = city.landmark && hasDedicatedComposition(city.art);
      if (reference) drawReferenceMotion(pixel, reference, light, season, elapsed, Boolean(bloom));
      else {
        if (city.landmark && !dedicated) drawCityMovement(pixel, city.art, elapsed, false, light === "night");
        drawSeasonalMovement(pixel, world, season, light, elapsed, city.seed, false, Boolean(bloom));
        if (city.landmark && !dedicated) {
          drawFeaturedAmbience(pixel, city.art, light, elapsed, bloom);
          drawNeighbourhoodMotion(pixel, city.art, light, season, elapsed, city.seed);
        }
      }
      if (city.landmark) paintLocalMoments(native,city.art,light,season,elapsed,city.seed);
      if (dedicated) paintDedicatedMotion(native,city.art,elapsed,light);
      else if (city.landmark) drawNativePostcardMotion(native,city.art,light,elapsed);
      const lionX = 25;
      const path = reference ? referencePathHeight(reference, lionX+24) : postcardPathHeight(city.art,lionX+24);
      return {rectangles,lionX:nativePixel(lionX),lionY:nativePixel(27+path-51)};
    });
    return {title,month:monthName.format(new Date(Date.UTC(2026,month-1,15))),season,label,frames};
  });
  return {name,country: countries.of(country) ?? country,code:country,lat,lng,featured:featuredDestinations.some(([city])=>city===name),periods};
});
if(scenes.length!==35 || new Set(scenes.map(city=>city.name)).size!==35) throw new Error("Expected 35 distinct featured destinations");
process.stdout.write(JSON.stringify({ width: postcardWidth, height: postcardHeight, lionSize, scenes }));
