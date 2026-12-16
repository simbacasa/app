import { paintResidentialArchitecture, paintResidentialStudy } from "./residential-architecture";
import { lionAsset, lionCell, lionSize, nativePixel, postcardCompactHeight, postcardHeight, postcardWidth, smallLionSize } from "./postcard-grid";
import { balancedIsMoving, paintBalancedMotion, isQuietPostcard, paintQuietMotion, paintQuietPostcard, quietLionPose, quietLionSize, quietLoop, quietPhase } from "./quiet-postcards";
import { isReferenceScene } from "./reference-scenes";
import { postcardBloom } from "./featured-art";
import { paintPostcardMotion, postcardLionPose } from "./postcard-frame";
import { useEffect, useRef } from "react";
import { subsolarPoint } from "./atmosphere";
import { drawPostcardArtwork } from "./city-artwork";
import { cityArtwork } from "./city-registry";
import { localScenery, postcardMonth, postcardSeason, regionalScenery, type PostcardLight, type PostcardSeason } from "./postcard-world";
import styles from "./noticeglobe.module.css";

function cityLight(now: Date, zone: string | undefined, lat: number, lng: number): PostcardLight {
  const hour = zone
    ? Number(new Intl.DateTimeFormat("en", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now))
    : new Date(now.getTime() + lng * 240_000).getUTCHours();
  const sun = subsolarPoint(now.getTime());
  const radians = Math.PI / 180;
  const daylight = Math.sin(lat * radians) * Math.sin(sun.lat * radians) +
    Math.cos(lat * radians) * Math.cos(sun.lat * radians) * Math.cos((lng - sun.lng) * radians);
  if (daylight < -0.1045) return "night";
  if (daylight < 0.18) return hour < 12 ? "morning" : "evening";
  return "day";
}

let atlas: Promise<HTMLImageElement> | undefined;
function lionAtlas() {
  return atlas ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = lionAsset;
  }).catch((error: unknown) => { atlas = undefined; throw error; });
}

export function CityPostcard({ name, country, lat, lng, compact, submittedAt, lighting, season, paused = false, quiet = false, localDate, smallerLion = false, previousArtwork = false, quietArtwork = false, architectureStudy = false }: {
  name: string; country: string; lat: number; lng: number; compact: boolean; submittedAt?: number; lighting?: PostcardLight; season?: PostcardSeason; paused?: boolean; quiet?: boolean; localDate?: string; smallerLion?: boolean; previousArtwork?: boolean; quietArtwork?: boolean | "balanced" | "architecture"; architectureStudy?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const city = cityArtwork(name, country, lat, lng);
    const architectural = quietArtwork === "architecture";
    const quietCity = quietArtwork && city.landmark && isQuietPostcard(city.art) ? city.art : null;
    const balanced = quietArtwork === "balanced" || architectural;
    const world = (city.landmark ? localScenery[city.art] : undefined) ?? regionalScenery(country.toUpperCase(), lat);
    const background = document.createElement("canvas");
    background.width = postcardWidth;
    background.height = postcardHeight;
    const ground = background.getContext("2d");
    if (!ground) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let image: HTMLImageElement | undefined;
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
        light = lighting ?? cityLight(now, city.zone, lat, lng);
        localSeason = season ?? postcardSeason(now, city.zone, lat, lng, world.climate, city.landmark ? city.art : undefined);
        bloom = city.landmark ? postcardBloom(city.art, postcardMonth(now, city.zone, lng), season) : undefined;
        if (architectureStudy) paintResidentialStudy(backdrop, city.art, light, localSeason);
        else if (quietCity) paintQuietPostcard(backdrop, quietCity, light, localSeason, balanced);
        else drawPostcardArtwork(backdrop, city.art, light, city.landmark, city.seed, world, localSeason, bloom, previousArtwork);
        if (architectural && city.landmark && !architectureStudy) paintResidentialArchitecture(backdrop, city.art, light, localSeason);
      }
      context.imageSmoothingEnabled = false;
      context.drawImage(background, 0, crop, postcardWidth, canvas.height, 0, 0, postcardWidth, canvas.height);
      if (architectureStudy) return;
      if (quietCity) {
        if (!motion.matches && !paused && visible && !document.hidden) {
          const motionPainter = balanced ? paintBalancedMotion : paintQuietMotion;
          motionPainter(nativePaint, quietCity, light, localSeason, elapsed);
        }
      } else paintPostcardMotion(nativePaint, city, world, light, localSeason, elapsed, { bloom, encounter, reduced: motion.matches, paused, previousArtwork });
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
            ? quietPhase(time) === "walk" || balancedIsMoving(quietCity, time)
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
  }, [name, country, lat, lng, compact, submittedAt, lighting, season, paused, quiet, localDate, smallerLion, previousArtwork, quietArtwork, architectureStudy]);

  return <canvas ref={ref} aria-hidden="true" className={styles.cityArtwork} width={postcardWidth} height={compact ? postcardCompactHeight : postcardHeight} />;
}
