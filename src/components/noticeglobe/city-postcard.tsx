"use client";

import { paintPostcardSky, postcardSky } from "./postcard-sky";
import { seasonalFrontage, seasonalGardens, seasonalMotion, seasonalSky, winterFinish } from "./postcard-seasonal-atmosphere";
import { paintResidentialArchitecture, paintResidentialStudy, residentialArchitecture } from "./residential-architecture";
import { lionAsset, lionCell, lionSize, nativePixel, postcardCompactHeight, postcardHeight, postcardWidth, smallLionSize } from "./postcard-grid";
import { balancedIsMoving, paintBalancedMotion, isQuietPostcard, paintQuietMotion, paintQuietPostcard, quietLionPose, quietLionSize, quietLoop, quietPhase } from "./quiet-postcards";
import { isReferenceScene } from "./reference-scenes";
import { postcardBloom } from "./featured-art";
import { paintPostcardMotion, postcardLionPose } from "./postcard-frame";
import { useEffect, useRef, useState } from "react";
import { drawPostcardArtwork } from "./city-artwork";
import { cityArtwork } from "./city-registry";
import { localScenery, postcardLocalLight, postcardMonth, postcardSeason, regionalScenery, type PostcardLight, type PostcardSeason } from "./postcard-world";
import styles from "./noticeglobe.module.css";


let atlas: Promise<HTMLImageElement> | undefined;
function lionAtlas() {
  return atlas ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = lionAsset;
  }).catch((error: unknown) => { atlas = undefined; throw error; });
}

export function CityPostcard({ name, country, lat, lng, compact, submittedAt, lighting, season, paused = false, quiet = false, localDate, smallerLion = false, previousArtwork = false, quietArtwork = false, architectureStudy = false, previousArchitecture = false, previousAtmosphere = false, previousFinishing = false, artworkUrl, neutralFallback = false, de = false }: {
  artworkUrl?: string; neutralFallback?: boolean; de?: boolean;
  name: string; country: string; lat: number; lng: number; compact: boolean; submittedAt?: number; lighting?: PostcardLight; season?: PostcardSeason; paused?: boolean; quiet?: boolean; localDate?: string; smallerLion?: boolean; previousArtwork?: boolean; quietArtwork?: boolean | "balanced" | "architecture"; architectureStudy?: boolean; previousArchitecture?: boolean; previousAtmosphere?: boolean; previousFinishing?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) { setUnavailable(true); return; }
    const resolved = cityArtwork(name, country, lat, lng);
    const city = neutralFallback && !resolved.landmark ? { ...resolved, art: "generic" as const } : resolved;
    const architectural = quietArtwork === "architecture";
    const refineSeason = architectural && city.landmark;
    const polish = !previousAtmosphere;
    const finishing = polish && !previousFinishing;
    const quietCity = quietArtwork && city.landmark && isQuietPostcard(city.art) ? city.art : null;
    const balanced = quietArtwork === "balanced" || architectural;
    const world = (city.landmark ? localScenery[city.art] : undefined) ?? regionalScenery(country.toUpperCase(), lat);
    const snowy = Boolean(world.snow) || city.art === "Amsterdam";
    const background = document.createElement("canvas");
    background.width = postcardWidth;
    background.height = postcardHeight;
    const ground = background.getContext("2d");
    if (!ground) { setUnavailable(true); return; }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let image: HTMLImageElement | undefined;
    let generatedLayer: HTMLImageElement | undefined;
    let active = true;
    let animation = 0;
    let light: PostcardLight | undefined;
    let localSeason: PostcardSeason = "summer";
    let lastFrame = -1;
    let previousPose = 0;
    let bloom: ReturnType<typeof postcardBloom>;
    let visible = false;
    let celebrating = false;
    let encounter = Math.random() < .25;
    const claimCelebration = () => {
      if (!submittedAt || Date.now() - submittedAt > 5 * 60_000 || submittedAt > Date.now()) return false;
      const key = "noticeglobe-application-" + submittedAt;
      try {
        if (localStorage.getItem(key)) return false;
        localStorage.setItem(key, "seen");
        return true;
      } catch { return false; }
    };
    const reference = city.landmark && isReferenceScene(city.art) ? city.art : undefined;
    const sit = (quiet && city.seed % 3 !== 0) || city.seed % 5 === 2;
    const fullPose = 4600;
    const crossesScene = Boolean(reference || (city.landmark && city.art === "Amsterdam"));
    const duration = sit ? 3680 : 3100;
    const crop = compact ? nativePixel(15) : 0;
    const size = quietCity || architectural ? quietLionSize : smallerLion ? smallLionSize : lionSize;
    const cycle = quietCity ? quietLoop : 18_000;
    const backdrop = (x: number, y: number, width: number, height: number, colour: string) => {
      ground.fillStyle = colour;
      ground.fillRect(x, y, width, height);
    };
    const nativePaint = (x: number, y: number, width: number, height: number, colour: string) => {
      context.fillStyle = colour;
      context.fillRect(x, y - crop, width, height);
    };
    const paint = (elapsed: number) => {
      previousPose = elapsed;
      if (light === undefined) {
        const now = localDate ? new Date(localDate) : new Date();
        light = lighting ?? postcardLocalLight(now, city.zone, lat, lng);
        localSeason = season ?? postcardSeason(now, city.zone, lat, lng, world.climate, city.landmark ? city.art : undefined);
        bloom = city.landmark ? postcardBloom(city.art, postcardMonth(now, city.zone, lng), season) : undefined;
        const sky = previousAtmosphere ? undefined : postcardSky(now, lat, lng, localSeason, world.climate, lighting);
        const scenePaint = refineSeason && !sky ? seasonalSky(backdrop, light, localSeason, world.climate, false) : backdrop;
        if (generatedLayer && !architectureStudy) {
          paintPostcardSky(backdrop, postcardWidth, postcardHeight, nativePixel(33),
            sky ?? postcardSky(now, lat, lng, localSeason, world.climate, lighting));
          ground.filter = light === "night" ? "brightness(.68) saturate(.82)"
            : light === "evening" ? "brightness(.9) sepia(.12)" : "none";
          ground.drawImage(generatedLayer, 0, 0, postcardWidth, postcardHeight);
          ground.filter = "none";
        } else if (architectureStudy) paintResidentialStudy(backdrop, city.art, light, localSeason);
        else if (quietCity) paintQuietPostcard(scenePaint, quietCity, light, localSeason, balanced, architectural && finishing, sky);
        else drawPostcardArtwork(scenePaint, city.art, light, city.landmark, city.seed, world, localSeason, bloom, previousArtwork, sky);
        if (architectural && city.landmark && !architectureStudy) {
          paintResidentialArchitecture(backdrop, city.art, light, localSeason, previousArchitecture, polish, finishing);
          const fronts = residentialArchitecture[city.art]?.[1] ?? [];
          if (refineSeason) for (const [x, base, width, height] of fronts.slice(0, 3)) {
            seasonalFrontage(backdrop, [x, base, width, height], light, localSeason, world.climate,
              snowy && !["Berlin", "Kyoto", "Reykjavík"].includes(city.art), city.art);
          }
          if (refineSeason && polish) seasonalGardens(backdrop, city.art, light, localSeason, snowy);
          if (finishing && snowy && localSeason === "winter") {
            winterFinish(backdrop, city.art, light, fronts.map(([x, base, width, height]) => [x, base, width, height]));
          }
        }
      }
      context.imageSmoothingEnabled = false;
      context.drawImage(background, 0, crop, postcardWidth, canvas.height, 0, 0, postcardWidth, canvas.height);
      if (architectureStudy) return;
      if (quietCity) {
        if (!motion.matches && !paused && visible && !document.hidden) {
          if (balanced) paintBalancedMotion(nativePaint, quietCity, light, localSeason, elapsed, architectural && finishing);
          else paintQuietMotion(nativePaint, quietCity, light, localSeason, elapsed);
        }
      } else paintPostcardMotion(nativePaint, city, world, light, localSeason, elapsed, { bloom, encounter, reduced: motion.matches, paused, previousArtwork });
      if (refineSeason && visible && !paused && !motion.matches && !document.hidden) {
        seasonalMotion(nativePaint, city.art, localSeason, light, elapsed, snowy, finishing);
      }
      if (!image) return;
      const staticPose = motion.matches || paused || !visible;
      const pose = quietCity ? quietLionPose(elapsed, staticPose || document.hidden) : postcardLionPose(city, elapsed, { sit, staticPose, celebrating, size });
      context.save();
      context.translate(pose.left + (pose.direction === -1 ? size.width : 0), pose.top - crop);
      context.scale(pose.direction, 1);
      context.drawImage(image, pose.column * lionCell.width, pose.row * lionCell.height, lionCell.width, lionCell.height, 0, 0, size.width, size.height);
      context.restore();
    };
    const play = () => {
      cancelAnimationFrame(animation);
      if (!visible || motion.matches || paused || architectureStudy || document.hidden || !image) { paint(crossesScene ? fullPose : duration); return; }
      celebrating = !quietCity && claimCelebration();
      const start = performance.now();
      const tick = (time: number) => {
        const elapsed = time - start;
        const frame = Math.floor(elapsed / 66);
        if (frame !== lastFrame) {
          lastFrame = frame;
          if (elapsed >= 18_000) { celebrating = false; encounter = false; }
          const position = elapsed % cycle;
          const animatedAt = (time: number) => balanced && quietCity
            ? quietPhase(time) === "walk" || balancedIsMoving(quietCity, time) || (refineSeason && time >= 14_500 && time <= 17_000)
            : quietPhase(time) !== "still";
          if (!quietCity || animatedAt(position) || animatedAt(previousPose)) {
            paint(position);
          }
        }
        animation = requestAnimationFrame(tick);
      };
      animation = requestAnimationFrame(tick);
    };
    const visibilityChanged = () => {
      if (document.hidden) { cancelAnimationFrame(animation); paint(crossesScene ? fullPose : duration); }
      else { light = undefined; play(); }
    };
    const observer = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = Boolean(entry?.isIntersecting);
      if (!visible) cancelAnimationFrame(animation);
      else if (!wasVisible) play();
    });
    observer.observe(canvas);
    paint(crossesScene ? fullPose : duration);
    void lionAtlas().then(sprite => { if (active) { image = sprite; if (visible) play(); else paint(crossesScene ? fullPose : duration); } }).catch(() => undefined);
    if (artworkUrl && !city.landmark) {
      const layer = new Image();
      layer.onload = () => {
        if (!active) return;
        generatedLayer = layer;
        light = undefined;
        paint(previousPose);
      };
      layer.src = artworkUrl;
    }
    const refresh = window.setInterval(() => { light = undefined; paint(previousPose); }, 60_000);
    motion.addEventListener("change", play);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      active = false;
      observer.disconnect();
      cancelAnimationFrame(animation);
      window.clearInterval(refresh);
      motion.removeEventListener("change", play);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [name, country, lat, lng, compact, submittedAt, lighting, season, paused, quiet, localDate, smallerLion, previousArtwork, quietArtwork, architectureStudy, previousArchitecture, previousAtmosphere, previousFinishing, artworkUrl, neutralFallback]);

  if (unavailable) return <div role="status" className={styles.cityArtworkPlaceholder}>
    {de ? "Panorama ist gerade nicht verfügbar." : "The panorama is temporarily unavailable."}
  </div>;
  return <canvas ref={ref} aria-hidden="true" className={styles.cityArtwork} width={postcardWidth} height={compact ? postcardCompactHeight : postcardHeight} />;
}
