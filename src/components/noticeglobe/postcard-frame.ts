import { paintLocalMoments } from "./city-life";
import { drawCityMovement, type PixelBox } from "./city-cultural-art";
import type { cityArtwork } from "./city-registry";
import { drawFeaturedAmbience, postcardPathHeight, type postcardBloom } from "./featured-art";
import { drawNeighbourhoodMotion } from "./neighbourhood-details";
import { dedicatedWalkingSurface, hasDedicatedComposition, paintDedicatedMotion } from "./place-compositions";
import { drawNativePostcardMotion, lionCell, lionSize, nativePixel, postcardComposition } from "./postcard-grid";
import { drawSeasonalMovement, type localScenery, type PostcardLight, type PostcardSeason } from "./postcard-world";
import { drawReferenceMotion, isReferenceScene, referencePathHeight } from "./reference-scenes";

type Destination = ReturnType<typeof cityArtwork>;

export function paintPostcardMotion(box: PixelBox, city: Destination, world: (typeof localScenery)[string], light: PostcardLight, localSeason: PostcardSeason, elapsed: number, {
  bloom, encounter = false, reduced = false, paused = false, previousArtwork = false,
}: { bloom?: ReturnType<typeof postcardBloom>; encounter?: boolean; reduced?: boolean; paused?: boolean; previousArtwork?: boolean } = {}) {
  const reference = city.landmark && isReferenceScene(city.art) ? city.art : undefined;
  const dedicated = city.landmark && hasDedicatedComposition(city.art);
  const pixel = postcardComposition(box);
  if (city.landmark && !reference && !dedicated) drawCityMovement(pixel, city.art, elapsed, reduced, light === "night");
  if (!reduced && !paused && elapsed < 18_000) {
    if (reference) drawReferenceMotion(pixel, reference, light, localSeason, elapsed, Boolean(bloom), previousArtwork);
    else drawSeasonalMovement(pixel, world, localSeason, light, elapsed, city.seed, encounter, Boolean(bloom));
    if (city.landmark) paintLocalMoments(box, city.art, light, localSeason, elapsed, city.seed);
    if (dedicated) paintDedicatedMotion(box, city.art, elapsed, light, previousArtwork);
    else if (city.landmark) drawNativePostcardMotion(box, city.art, light, elapsed, previousArtwork);
    if (city.landmark && !reference && !dedicated) {
      drawFeaturedAmbience(pixel, city.art, light, elapsed, bloom);
      drawNeighbourhoodMotion(pixel, city.art, light, localSeason, elapsed, city.seed);
    }
  }
}

/** The row of a full postcard on which the lion's paws stand. */
export function pathHeight(city: Destination, x: number) {
  if (!city.landmark) return 79;
  const surface = dedicatedWalkingSurface(city.art, x);
  if (surface !== undefined) return surface;
  const position = x / 1.5;
  return nativePixel(isReferenceScene(city.art) ? referencePathHeight(city.art, position) : postcardPathHeight(city.art, position)) + 2;
}

export function postcardLionPose(city: Destination, elapsed: number, {
  sit = false, staticPose = false, celebrating = false, size = lionSize,
}: { sit?: boolean; staticPose?: boolean; celebrating?: boolean; size?: typeof lionSize } = {}) {
  const reference = city.landmark && isReferenceScene(city.art) ? city.art : undefined;
  const crossesScene = Boolean(reference || (city.landmark && city.art === "Amsterdam"));
  const pauseEnd = sit ? 2370 : 1790;
  const duration = sit ? 3680 : 3100;
  const pauseStart = crossesScene ? 2700 : 1150;
  const pauseStop = crossesScene ? 3820 : pauseEnd;
  const end = crossesScene ? 11000 : duration;
  elapsed = Math.min(end, elapsed);
  const pause = elapsed >= pauseStart && elapsed < pauseStop;
  const resting = elapsed >= end || staticPose;
  const distance = Math.min(pauseStart, elapsed) * (crossesScene ? .026 : .028) + Math.max(0, elapsed - pauseStop) * (crossesScene ? .024 : .029);
  const seated = sit && pause && elapsed >= pauseStart + 650;
  const column = resting || seated ? 0 : pause ? Math.min(5, Math.floor((elapsed - pauseStart) / 110)) : Math.floor(elapsed / 105) % 6;
  const jumping = celebrating && elapsed < 570;
  const row = jumping ? 4 : seated ? 5 : resting ? 0 : pause ? 6 : 1;
  const direction = pause && elapsed < pauseStart + 280 ? 1 : -1;
  const x = crossesScene && resting && elapsed < end ? 48 : Math.round(-16 + distance);
  const pathOffset = reference ? referencePathHeight(reference, x + 24) - 51 : city.landmark ? postcardPathHeight(city.art, x + 24) - 51 : 0;
  const left = nativePixel(x) + Math.round((lionSize.width - size.width) / 2);
  const surface = city.landmark ? dedicatedWalkingSurface(city.art, nativePixel(x + 24)) : undefined;
  const pawBaseline = seated || row === 6 ? 23 : 25;
  const top = surface === undefined
    ? nativePixel(27 + pathOffset) + lionSize.height - size.height
    : surface - Math.round(size.height * pawBaseline / lionCell.height);
  return { column, row, direction, left, top };
}
